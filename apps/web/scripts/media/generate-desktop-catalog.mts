/**
 * Generates the public wallpaper catalog feed for the desktop client:
 *   apps/api/src/modules/wallpapers/catalog-data.json
 *
 * The feed is served by GET /v1/wallpapers/catalog
 * (apps/api/src/modules/wallpapers/wallpapers.routes.ts). Run from apps/web:
 *   npx tsx scripts/media/generate-desktop-catalog.mts
 *
 * Sources (all local — no network):
 * - lib/wallpapers.ts PUBLIC_WALLPAPERS: the rights-filtered image presets.
 * - public/images/wallpapers/** and public/images/styles/**: bytes for
 *   sizeBytes/sha256/publishedAt plus the -640/-1280 webp variant checks.
 * - public/videos/live-demos/*.mp4: live wallpapers. Titles for the six AI
 *   demos come from the THEMES registry in scripts/media/gen-live-demos.mjs
 *   (mirrored by lib/live-demos.ts LIVE_DEMOS); the eight archived CC0 demos
 *   are registered in lib/live-demos.ts ARCHIVED_LIVE_DEMOS, whose measured
 *   dimensions are also confirmed by the scripts/media/generated-demos.json
 *   sidecar. Actual dimensions are parsed from each MP4 tkhd box and MUST
 *   match the registry values — a mismatch fails the run.
 *
 * Determinism: the committed JSON is byte-stable for a given working tree.
 * updatedAt is the max mtime of every catalog input file (never Date.now()).
 *
 * Catalog policy:
 * - Images: only PUBLIC_WALLPAPERS entries (canPubliclyDisplay && image set,
 *   which already excludes review-pending), never reviewStatus removed/
 *   rejected, and excluded entirely when canOfferDownload is false — the
 *   desktop client hard-requires downloadUrl, so a display-only entry would
 *   fail the client's whole-catalog parse.
 * - Videos: every mp4 under public/videos/live-demos whose poster exists
 *   (all of them are verified + downloadable in data/media-rights.json).
 * - Video ids are the mp4 basename; when a basename collides with an image
 *   preset id (the client rejects duplicate ids) the suffix "-live" is
 *   appended.
 */

import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PRESET_WALLPAPERS, PUBLIC_WALLPAPERS } from "../../lib/wallpapers";

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const WEB_ROOT = resolve(SCRIPT_DIR, "../..");
const OUTPUT_PATH = resolve(
  SCRIPT_DIR,
  "../../../api/src/modules/wallpapers/catalog-data.json"
);
const SITE_ORIGIN = "https://wallhaze.com";
const WALLPAPER_IMAGE_DIR = "/images/wallpapers";
const LIVE_DEMO_DIR = "/videos/live-demos";

interface CatalogItem {
  id: string;
  title: string;
  kind: "image" | "video";
  downloadUrl: string;
  thumbnailUrl: string;
  previewUrl?: string;
  width?: number;
  height?: number;
  sizeBytes: number;
  sha256: string;
  fileType: string;
  publishedAt: string;
  category: string;
  tags: string[];
  popularity: number;
}

/**
 * Live-demo registry: id (mp4 basename) → title + expected dimensions.
 * Titles/dimensions sourced from lib/live-demos.ts (LIVE_DEMOS + the
 * archived list) — the six AI-demo titles are identical to the THEMES
 * registry in scripts/media/gen-live-demos.mjs.
 */
const VIDEO_REGISTRY: Record<string, { title: string; width: number; height: number }> = {
  "haunted-manor": { title: "Haunted Manor", width: 1280, height: 704 },
  "sakura-night-anime": { title: "Sakura Night", width: 1280, height: 704 },
  "seoul-neon-rain": { title: "Seoul Neon Rain", width: 1280, height: 704 },
  "mecha-awakening": { title: "Mecha Awakening", width: 1280, height: 704 },
  "interstellar-frontier": { title: "Interstellar Frontier", width: 1280, height: 704 },
  "dragon-realm": { title: "Dragon Realm", width: 1280, height: 704 },
  "night-sakura": { title: "Night Sakura", width: 720, height: 1280 },
  "neon-rain": { title: "Neon Rain", width: 720, height: 1280 },
  "star-drift": { title: "Star Drift", width: 1280, height: 720 },
  "jellyfish-glow": { title: "Jellyfish Glow", width: 1024, height: 1024 },
  "aurora-veil": { title: "Aurora Veil", width: 1280, height: 720 },
  "sunset-station": { title: "Sunset Station", width: 1280, height: 720 },
  "forest-light": { title: "Forest Light", width: 1280, height: 720 },
  "flower-field": { title: "Flower Field", width: 720, height: 1280 },
};

/* ---- MP4 tkhd dimension parser (no external dependency) ---- */

interface BoxRange {
  type: string;
  contentStart: number;
  boxEnd: number;
}

/** Walks ISO-BMFF boxes within [start, end), reporting content ranges. */
function walkBoxes(buffer: Buffer, start: number, end: number, visit: (box: BoxRange) => void): void {
  let offset = start;
  while (offset + 8 <= end) {
    let size = buffer.readUInt32BE(offset);
    const type = buffer.toString("latin1", offset + 4, offset + 8);
    let headerSize = 8;
    if (size === 1) {
      // 64-bit largesize header.
      if (offset + 16 > end) return;
      size = buffer.readUInt32BE(offset + 8) * 2 ** 32 + buffer.readUInt32BE(offset + 12);
      headerSize = 16;
    } else if (size === 0) {
      // Size 0: box extends to the end of its enclosing container/file.
      size = end - offset;
    }
    if (size < headerSize || offset + size > end) return;
    visit({ type, contentStart: offset + headerSize, boxEnd: offset + size });
    offset += size;
  }
}

/**
 * Video dimensions from the first tkhd box found under moov → trak.
 * tkhd stores width/height as the final 8 bytes of the box in 16.16 fixed
 * point. Returns null when the structure cannot be parsed confidently.
 */
function parseMp4Dimensions(filePath: string): { width: number; height: number } | null {
  const buffer = readFileSync(filePath);
  const tkhdBoxes: Array<{ boxEnd: number }> = [];
  const walk = (start: number, end: number, depth: number): void => {
    if (depth > 4) return;
    walkBoxes(buffer, start, end, (box) => {
      if (box.type === "moov" || box.type === "trak") {
        walk(box.contentStart, box.boxEnd, depth + 1);
      } else if (box.type === "tkhd") {
        tkhdBoxes.push({ boxEnd: box.boxEnd });
      }
    });
  };
  walk(0, buffer.length, 0);
  for (const { boxEnd } of tkhdBoxes) {
    if (boxEnd < 8) continue;
    const width = buffer.readUInt32BE(boxEnd - 8) / 65536;
    const height = buffer.readUInt32BE(boxEnd - 4) / 65536;
    const round = (value: number) => Math.round(value);
    if (
      width > 0 && height > 0 &&
      width <= 8192 && height <= 8192 &&
      Math.abs(width - round(width)) < 0.01 &&
      Math.abs(height - round(height)) < 0.01
    ) {
      return { width: round(width), height: round(height) };
    }
  }
  return null;
}

/* ---- Shared file helpers ---- */

interface FileFacts {
  sizeBytes: number;
  sha256: string;
  publishedAt: string;
}

const allInputMtimes: number[] = [];

function fileFacts(absolutePath: string): FileFacts {
  if (!existsSync(absolutePath)) {
    throw new Error(`[desktop-catalog] Missing catalog input file: ${absolutePath}`);
  }
  const stats = statSync(absolutePath);
  allInputMtimes.push(stats.mtimeMs);
  const bytes = readFileSync(absolutePath);
  return {
    sizeBytes: bytes.length,
    sha256: createHash("sha256").update(bytes).digest("hex"),
    publishedAt: stats.mtime.toISOString(),
  };
}

/** Relative site path ("/images/…") → absolute https://wallhaze.com URL. */
function siteUrl(relativePath: string): string {
  if (/^https?:\/\//.test(relativePath)) return relativePath;
  return SITE_ORIGIN + relativePath;
}

/* ---- Image entries ---- */

const excluded = {
  reviewPending: 0,
  removedOrRejected: 0,
  downloadWithheld: 0,
};

const usedIds = new Set<string>();

function sanitizeId(rawId: string): string {
  const sanitized = rawId.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
  if (!sanitized) throw new Error(`[desktop-catalog] Wallpaper id "${rawId}" sanitizes to empty`);
  return sanitized;
}

function claimId(desired: string): string {
  const id = usedIds.has(desired) ? `${desired}-live` : desired;
  usedIds.add(id);
  return id;
}

const imageItems: CatalogItem[] = [];
for (const wallpaper of PUBLIC_WALLPAPERS) {
  if (wallpaper.reviewStatus === "removed" || wallpaper.reviewStatus === "rejected") {
    excluded.removedOrRejected += 1;
    continue;
  }
  if (!wallpaper.canPubliclyDisplay || wallpaper.image === null) {
    excluded.reviewPending += 1;
    continue;
  }
  if (!wallpaper.canOfferDownload) {
    // The desktop client hard-requires downloadUrl on every entry; a
    // display-only entry would poison the whole-catalog parse.
    excluded.downloadWithheld += 1;
    continue;
  }
  const image = wallpaper.image;
  const id = sanitizeId(wallpaper.id);
  const diskPath = resolve(WEB_ROOT, "public" + image);
  const facts = fileFacts(diskPath);

  const downloadUrl = siteUrl(image);
  const variantBase = image.replace(/\.(jpg|jpeg|png|webp)$/i, "");
  const thumbnailVariant = `${variantBase}-640.webp`;
  const previewVariant = `${variantBase}-1280.webp`;
  const hasThumbnailVariant = image.startsWith(WALLPAPER_IMAGE_DIR)
    && existsSync(resolve(WEB_ROOT, "public" + thumbnailVariant));
  const hasPreviewVariant = image.startsWith(WALLPAPER_IMAGE_DIR)
    && existsSync(resolve(WEB_ROOT, "public" + previewVariant));

  const fileTypeMatch = /\.([a-z0-9]+)$/i.exec(image);
  if (!fileTypeMatch) throw new Error(`[desktop-catalog] Cannot derive fileType from ${image}`);

  imageItems.push({
    id,
    title: wallpaper.title,
    kind: "image",
    downloadUrl,
    thumbnailUrl: hasThumbnailVariant ? siteUrl(thumbnailVariant) : downloadUrl,
    ...(hasPreviewVariant ? { previewUrl: siteUrl(previewVariant) } : {}),
    width: wallpaper.width,
    height: wallpaper.height,
    sizeBytes: facts.sizeBytes,
    sha256: facts.sha256,
    fileType: fileTypeMatch[1].toLowerCase(),
    publishedAt: facts.publishedAt,
    category: wallpaper.styleId,
    tags: [wallpaper.styleId, ...wallpaper.nativeDevices],
    popularity: 0,
  });
  claimId(id);
}

/* ---- Video entries ---- */

const videoDir = resolve(WEB_ROOT, "public" + LIVE_DEMO_DIR);
const videoFiles = existsSync(videoDir)
  ? readdirSync(videoDir).filter((name) => name.endsWith(".mp4")).sort()
  : [];
if (videoFiles.length === 0) {
  throw new Error(`[desktop-catalog] No live-demo videos found in ${videoDir}`);
}

const videoItems: CatalogItem[] = [];
for (const fileName of videoFiles) {
  const baseName = fileName.replace(/\.mp4$/, "");
  const registered = VIDEO_REGISTRY[baseName];
  if (!registered) {
    throw new Error(
      `[desktop-catalog] Live demo "${baseName}" is missing from the generator registry — add its title/dimensions from lib/live-demos.ts.`
    );
  }
  const videoPath = resolve(videoDir, fileName);
  const posterRelative = `${LIVE_DEMO_DIR}/${baseName}.jpg`;
  const posterPath = resolve(WEB_ROOT, "public" + posterRelative);
  if (!existsSync(posterPath)) {
    throw new Error(`[desktop-catalog] Live demo poster missing: ${posterRelative}`);
  }

  const parsed = parseMp4Dimensions(videoPath);
  if (!parsed) {
    throw new Error(`[desktop-catalog] Could not parse MP4 dimensions from ${fileName}`);
  }
  if (parsed.width !== registered.width || parsed.height !== registered.height) {
    throw new Error(
      `[desktop-catalog] ${fileName} measures ${parsed.width}x${parsed.height} but the registry claims ${registered.width}x${registered.height} — update VIDEO_REGISTRY.`
    );
  }

  const facts = fileFacts(videoPath);
  const desired = sanitizeId(baseName);
  const id = claimId(desired);
  if (id !== desired) {
    console.log(`  renamed video id: ${baseName} → ${id} (collides with an image preset id)`);
  }
  videoItems.push({
    id,
    title: registered.title,
    kind: "video",
    downloadUrl: siteUrl(`${LIVE_DEMO_DIR}/${fileName}`),
    thumbnailUrl: siteUrl(posterRelative),
    width: parsed.width,
    height: parsed.height,
    sizeBytes: facts.sizeBytes,
    sha256: facts.sha256,
    fileType: "mp4",
    publishedAt: facts.publishedAt,
    category: "live-demo",
    tags: ["live", "dynamic"],
    popularity: 0,
  });
}

/* ---- Assemble, hash, write ---- */

const wallpapers: CatalogItem[] = [...imageItems, ...videoItems];
wallpapers.forEach((item, index) => {
  item.popularity = index;
});

// Version: sha256 over the id-sorted item list, first 16 hex chars.
const sortedForHash = [...wallpapers].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
const version = createHash("sha256")
  .update(JSON.stringify(sortedForHash))
  .digest("hex")
  .slice(0, 16);

// Deterministic updatedAt: max mtime across every input file read above.
if (allInputMtimes.length === 0) {
  throw new Error("[desktop-catalog] No input files were read — refusing to generate");
}
const updatedAt = new Date(Math.max(...allInputMtimes)).toISOString();

const doc = {
  version,
  updatedAt,
  wallpapers,
};

mkdirSync(dirname(OUTPUT_PATH), { recursive: true });
writeFileSync(OUTPUT_PATH, `${JSON.stringify(doc, null, 2)}\n`, "utf8");

const totalCandidates = PRESET_WALLPAPERS.length + videoFiles.length;
const excludedCount =
  excluded.removedOrRejected + excluded.downloadWithheld +
  (PRESET_WALLPAPERS.length - PUBLIC_WALLPAPERS.length - excluded.removedOrRejected - excluded.downloadWithheld);

console.log(
  [
    `images: ${imageItems.length}`,
    `videos: ${videoItems.length}`,
    `excluded: ${excludedCount}`,
    `  review-pending/hidden: ${PRESET_WALLPAPERS.length - PUBLIC_WALLPAPERS.length}`,
    `  removed/rejected: ${excluded.removedOrRejected}`,
    `  download-withheld: ${excluded.downloadWithheld}`,
    `version: ${version}`,
    `updatedAt: ${updatedAt}`,
    `output: ${OUTPUT_PATH}`,
  ].join("\n")
);

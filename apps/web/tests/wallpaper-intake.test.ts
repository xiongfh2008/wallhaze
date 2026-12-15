import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { getWallpaperBySlug } from "@/lib/wallpapers";
import { canDownloadMediaPath } from "@/lib/media-rights";
import { IMAGE_VARIANTS } from "@/lib/image-variants.generated";
import { reviewedIntake, verifiedIntake } from "./reviewed-intake";

const languages = ["en", "zh", "ja", "ko", "es", "fr", "de"];
const fields = ["title", "alt", "description", "seoTitle", "seoDescription"];
const prefix = "incoming.wallpaper.";

describe("reviewed wallpaper intake", () => {
  it("keeps an audit trail and matches each downloadable original to its preset and derived previews", async () => {
    // Batch 06 contributed 22 records. A withdrawn file keeps its audit row.
    expect(reviewedIntake.length).toBeGreaterThanOrEqual(22);
    expect(new Set(verifiedIntake.map((a) => a.sha256)).size).toBe(verifiedIntake.length);
    for (const asset of verifiedIntake) {
      const id = asset.assetId.slice(prefix.length);
      expect(asset.assetId.startsWith(prefix), id).toBe(true);
      expect(id.endsWith("-h" + asset.sha256?.slice(0, 10)), id).toBe(true);
      expect(asset.reviewedAt, id).toBeTruthy();
      expect(asset.reviewedBy, id).toBeTruthy();
      expect(asset.licenseEvidence, id).toBeTruthy();
      expect(asset.thirdPartyRights, id).toBeTruthy();
      if (asset.aiGenerated === true) expect(asset.provider, id).toBeTruthy();
      expect(canDownloadMediaPath(asset.path), id).toBe(true);
      const wallpaper = getWallpaperBySlug(id);
      const source = path.join(process.cwd(), "public", asset.path);
      const original = await sharp(source).metadata();
      expect(wallpaper, id).toMatchObject({
        image: asset.path,
        canOfferDownload: true,
        canPubliclyDisplay: true,
        width: original.width,
        height: original.height,
      });
      const widths = [640, 960, 1280, 1920].filter((width) => width <= original.width);
      if (widths.length === 0) continue;
      expect(IMAGE_VARIANTS[asset.path], id).toEqual({ widths, natural: original.width });
      for (const width of widths) {
        const preview = source.replace(/\.[^.]+$/, "-" + width + ".webp");
        const info = await sharp(preview).metadata();
        expect(info, id).toMatchObject({ format: "webp", width });
        expect(Math.abs(info.height - original.height * width / original.width), id).toBeLessThanOrEqual(1);
      }
    }
  });

  it.each(languages)("provides all five %s fields for each reviewed detail page", (language) => {
    const messages = JSON.parse(readFileSync(path.join(process.cwd(), "messages", language + ".json"), "utf8"));
    for (const asset of verifiedIntake) {
      const id = asset.assetId.slice(prefix.length);
      for (const field of fields) {
        expect(messages.galleryWallpapers[id]?.[field], id + "." + field).toMatch(/\S/);
      }
    }
  });
});

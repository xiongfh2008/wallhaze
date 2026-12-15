import { downloadImage, timestampedBaseName, type DownloadResult } from "@/lib/download";
import { savedGalleryWallpaper, savedLiveWallpaper } from "@/lib/gallery-favorites";
import { trackDownloadResult, trackGalleryEvent } from "@/lib/gallery-events";

// Public catalog attempts only. No URLs, prompts, artwork bytes or account data.
export const DOWNLOAD_KEY = "wallhaze.public-downloads.v1";
export const DOWNLOAD_LIMIT = 50;
const CHANGED = "wallhaze:public-downloads";
type Kind = "image" | "video";
type Status = "started" | "opened" | "failed";
export interface Attempt {
  id: string;
  kind: Kind;
  at: number;
  status: Status;
}
type Snapshot = readonly Attempt[] | null;
const EMPTY: Snapshot = [];
let cached: Snapshot = EMPTY;
let previous: string | null = null;

function parse(raw: string | null): Snapshot {
  if (!raw) return EMPTY;
  if (raw.length > 32768) return null;
  const data: unknown = JSON.parse(raw);
  if (!Array.isArray(data)) return null;
  const rows: Attempt[] = [];
  for (const item of data.slice(0, DOWNLOAD_LIMIT)) {
    const { id, kind, at, status } = item ?? {};
    if (typeof id !== "string" || !/^[a-z0-9][a-z0-9-]{0,79}$/.test(id)
        || (kind !== "image" && kind !== "video")
        || !Number.isSafeInteger(at) || at <= 0 || at > 8640000000000000
        || (status !== "started" && status !== "opened" && status !== "failed")
        || rows.some(row => row.at === at && row.id === id && row.kind === kind)) continue;
    rows.push({ id, kind, at, status });
  }
  return rows;
}

export function downloadSnapshot(): Snapshot {
  try {
    const raw = window.localStorage.getItem(DOWNLOAD_KEY);
    if (raw !== previous) {
      const parsed = parse(raw);
      previous = raw;
      cached = parsed;
    }
    return cached;
  } catch {
    return null;
  }
}

export function serverDownloads(): Snapshot { return EMPTY; }
export function subscribeDownloads(update: () => void) {
  function storage(e: StorageEvent) {
    if (e.key === null || e.key === DOWNLOAD_KEY) update();
  }
  window.addEventListener("storage", storage);
  window.addEventListener(CHANGED, update);
  return () => {
    window.removeEventListener("storage", storage);
    window.removeEventListener(CHANGED, update);
  };
}

function write(rows: readonly Attempt[]) {
  try {
    if (rows.length) window.localStorage.setItem(DOWNLOAD_KEY, JSON.stringify(rows.slice(0, DOWNLOAD_LIMIT)));
    else window.localStorage.removeItem(DOWNLOAD_KEY);
    window.dispatchEvent(new Event(CHANGED));
    return true;
  } catch { return false; }
}

export function deleteDownload(item: Attempt) {
  const rows = downloadSnapshot();
  return !!rows && write(rows.filter(r => r.at !== item.at || r.kind !== item.kind || r.id !== item.id));
}
export function clearDownloads() { return write([]); }

// Re-resolve even for a retry from a stale tab. Never follow stored paths.
export async function downloadWallpaper(
  kind: Kind, id: string, surface: "gallery" | "detail" | "downloads" | "studio"
): Promise<DownloadResult> {
  const image = kind === "image" ? savedGalleryWallpaper(id) : null;
  const live = kind === "video" ? savedLiveWallpaper(id) : null;
  const url = image?.image ?? live?.video;
  if (!url) return "failed";
  const fields = { surface, wallpaper_id: id, media_type: kind,
    device: image?.nativeDevices[0] ?? live?.devices[0] };
  trackGalleryEvent(kind === "video" ? "live_download_click" : "download_click", fields);
  let result: DownloadResult;
  try {
    result = await downloadImage({
      url, baseName: timestampedBaseName("wallhaze-" + id),
      fallbackMime: live ? "video/mp4" : undefined,
    });
  } catch { result = "failed"; }
  trackDownloadResult(result, fields);
  const rows = downloadSnapshot();
  if (rows) {
    let at = Date.now();
    while (rows.some(r => r.at === at && r.id === id && r.kind === kind)) at++;
    write([{ id, kind, at, status: result === "downloaded" ? "started" : result }, ...rows]);
  }
  return result;
}

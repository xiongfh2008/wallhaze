// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { downloadImage } from "@/lib/download";
import {
  DOWNLOAD_KEY, DOWNLOAD_LIMIT, clearDownloads, deleteDownload, downloadSnapshot,
  downloadWallpaper, serverDownloads, subscribeDownloads,
} from "@/lib/wallpaper-downloads";

vi.mock("@/lib/download", () => ({
  downloadImage: vi.fn(), timestampedBaseName: (s: string) => s,
}));
const still = "b2-magic-forest-well";
const video = "haunted-manor";
const run = vi.mocked(downloadImage);

describe("public wallpaper download history", () => {
  beforeEach(() => {
    localStorage.clear();
    run.mockReset().mockResolvedValue("downloaded");
  });
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

  it("separates catalog images from videos and records handoffs, opens and failures", async () => {
    const events: object[] = [];
    vi.stubGlobal("dataLayer", events);
    await downloadWallpaper("image", still, "detail");
    expect(run).toHaveBeenCalledWith(expect.objectContaining({ url: "/images/wallpapers/" + still + ".jpg" }));
    run.mockResolvedValueOnce("opened").mockRejectedValueOnce(new Error("offline"));
    await downloadWallpaper("video", video, "gallery");
    expect(run).toHaveBeenLastCalledWith(expect.objectContaining({ url: "/videos/live-demos/haunted-manor.mp4" }));
    await downloadWallpaper("image", still, "downloads");
    expect(downloadSnapshot()).toMatchObject([
      { kind: "image", status: "failed" }, { kind: "video", status: "opened" }, { kind: "image", status: "started" },
    ]);
    expect(events.map(e => (e as {event: string}).event)).toEqual([
      "download_click","download_started","live_download_click","download_opened","download_click","download_failed",
    ]);
    expect(localStorage.getItem(DOWNLOAD_KEY)).not.toMatch(/http|\.jpg|mp4|prompt|token|url/i);
    expect(serverDownloads()).toEqual([]);
    expect(downloadSnapshot()).toBe(downloadSnapshot());
  });

  it("ignores stored URLs, rejects unknown, mismatched or withdrawn IDs and keeps stale entries removable", async () => {
    const row = { id: "retired-work", kind: "image", at: 1, status: "started", url: "https://example.invalid/private" };
    localStorage.setItem(DOWNLOAD_KEY, JSON.stringify([row, row, null, { ...row, id: "../tmp" }, { ...row, at: -1 }]));
    const rows = downloadSnapshot()!;
    expect(rows).toEqual([{ id: row.id, kind: "image", at: 1, status: "started" }]);
    expect(await downloadWallpaper("image",row.id,"downloads")).toBe("failed");
    expect(await downloadWallpaper("image",video,"downloads")).toBe("failed");
    expect(await downloadWallpaper("video",still,"downloads")).toBe("failed");
    expect(run).not.toHaveBeenCalled();
    expect(deleteDownload(rows[0])).toBe(true);
    expect(downloadSnapshot()).toEqual([]);
  });

  it("bounds attempts and only clears this store, including across tabs", async () => {
    const update = vi.fn();
    const stop = subscribeDownloads(update);
    try {
      vi.spyOn(Date, "now").mockReturnValue(1000);
      localStorage.setItem("other", "kept");
      for (let i=0; i<DOWNLOAD_LIMIT+2; i++) await downloadWallpaper("image",still,"gallery");
      const rows = downloadSnapshot()!;
      expect(rows).toHaveLength(DOWNLOAD_LIMIT);
      expect(new Set(rows.map(x => x.at)).size).toBe(DOWNLOAD_LIMIT);
      deleteDownload(rows[1]);
      expect(downloadSnapshot()).toHaveLength(DOWNLOAD_LIMIT-1);
      expect(clearDownloads()).toBe(true);
      expect(localStorage.getItem("other")).toBe("kept");
      update.mockClear();
      window.dispatchEvent(new StorageEvent("storage",{key:"other"}));
      window.dispatchEvent(new StorageEvent("storage",{key:DOWNLOAD_KEY}));
      window.dispatchEvent(new StorageEvent("storage",{key:null}));
      expect(update).toHaveBeenCalledTimes(2);
    } finally { stop(); }
  });

  it("never lets corrupt or blocked storage stop an approved download", async () => {
    localStorage.setItem(DOWNLOAD_KEY, "{");
    expect(downloadSnapshot()).toBeNull();
    expect(await downloadWallpaper("image", still, "gallery")).toBe("downloaded");
    expect(clearDownloads()).toBe(true);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("storage full"); });
    expect(await downloadWallpaper("video", video, "detail")).toBe("downloaded");
    expect(downloadSnapshot()).toEqual([]);
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("no access"); });
    expect(downloadSnapshot()).toBeNull();
    expect(await downloadWallpaper("image", still, "gallery")).toBe("downloaded");
  });
});

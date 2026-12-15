import { describe, expect, it } from "vitest";
import { publicLiveWallpapers, getPublicLiveWallpaper, liveGroup, LIVE_GROUPS } from "@/lib/public-live-wallpapers";
import { MEDIA_RIGHTS } from "@/lib/media-rights";
import { LIVE_DEMOS, ARCHIVED_LIVE_DEMOS } from "@/lib/live-demos";
import { routing } from "@/i18n/routing";
import { absoluteLocaleUrl } from "@/lib/seo";
import sitemap from "@/app/sitemap";

describe("live wallpaper gallery", () => {
  it("lists the six current cleared downloadable demos, never archived media", () => {
    const items = publicLiveWallpapers();
    expect(items.map(x => x.id)).toEqual(LIVE_DEMOS.map(x => x.id));
    expect(items.some(x => ARCHIVED_LIVE_DEMOS.some(a => a.id === x.id))).toBe(false);
    for (const item of items) {
      expect(item.devices).toEqual(["desktop"]);
      expect(item.video.endsWith(".mp4")).toBe(true);
    }
  });
  it("removes a video when download rights or poster display rights are withdrawn", () => {
    const first = LIVE_DEMOS[0];
    for (const changed of [MEDIA_RIGHTS.map(r => r.path === first.video ? {...r, canOfferDownload: false} : r),
      MEDIA_RIGHTS.map(r => r.path === first.poster ? {...r, canPubliclyDisplay: false} : r)]) {
      expect(publicLiveWallpapers(changed).some(x => x.id === first.id)).toBe(false);
    }
    expect(publicLiveWallpapers([])).toEqual([]);
  });
  it("resolves only approved details and groups all current videos", () => {
    for (const item of publicLiveWallpapers()) {
      expect(getPublicLiveWallpaper(item.id)?.id).toBe(item.id);
      expect(LIVE_GROUPS).toContain(liveGroup(item.id));
      expect(getPublicLiveWallpaper(item.id, [])).toBeNull();
    }
    for (const item of ARCHIVED_LIVE_DEMOS) expect(getPublicLiveWallpaper(item.id)).toBeNull();
    expect(getPublicLiveWallpaper("not-a-video")).toBeNull();
  });
  it("publishes the gallery in each language sitemap", () => {
    const urls = new Set(sitemap().map(x => x.url));
    for (const locale of routing.locales) {
      expect(urls.has(absoluteLocaleUrl(locale, "/live-wallpapers"))).toBe(true);
      expect(urls.has(absoluteLocaleUrl(locale, "/live-wallpaper-guide"))).toBe(true);
      for (const item of publicLiveWallpapers()) expect(urls.has(absoluteLocaleUrl(locale, "/live-wallpapers/" + item.id))).toBe(true);
    }
  });
});

import { describe, expect, it } from "vitest";
import { WALLPAPER_PRESETS, resizeTarget, resizerHref, estimatedScreenSize } from "@/lib/wallpaper-presets";
import { validOutput } from "@/lib/wallpaper-crop";
import { getCollection, getCollectionWallpapers } from "@/lib/collections";
import sitemap from "@/app/sitemap";
import { routing } from "@/i18n/routing";
import { absoluteLocaleUrl } from "@/lib/seo";
describe("wallpaper growth tools", () => {
  it("validates the resize handoff and screen estimate", () => {
    expect(new Set(WALLPAPER_PRESETS.map(p => p.width + "x" + p.height)).size).toBe(WALLPAPER_PRESETS.length);
    for (const p of WALLPAPER_PRESETS) {
      expect(validOutput(p)).toBe(true);
      const url = new URL(resizerHref(p, "sample"), "https://wallhaze.com");
      expect(resizeTarget(url.searchParams)).toEqual({ width: p.width, height: p.height });
      expect(url.searchParams.get("art")).toBe("sample");
    }
    for (const q of ["w=64&h=9999", "w=4096&h=4096", "w=1e3&h=200", "w=100&h=100.5", "w=100"]) {
      expect(resizeTarget(new URLSearchParams(q))).toBeNull();
    }
    expect(estimatedScreenSize(390, 844, 3)).toEqual({ width: 1170, height: 2532 });
    expect(estimatedScreenSize(0, 100, 2)).toBeNull();
  });
  it("only includes matching public originals and publishes the localized size guide", () => {
    for (const device of ["phone", "desktop"] as const) {
      const collection = getCollection(device);
      if (!collection) continue;
      const items = getCollectionWallpapers(collection);
      expect(items.length).toBeGreaterThanOrEqual(8);
      expect(items.every(w => w.nativeDevices.includes(device) && w.canOfferDownload && w.canPubliclyDisplay && !!w.image)).toBe(true);
    }
    const urls = new Set(sitemap().map(x => x.url));
    for (const locale of routing.locales) expect(urls.has(absoluteLocaleUrl(locale, "/wallpaper-size"))).toBe(true);
  });
});

import { describe, expect, it } from "vitest";
import { WALLPAPER_PRESETS, resizeTarget, resizerHref, estimatedScreenSize, gradientEndpoints, isHexColor } from "@/lib/wallpaper-presets";
import { DEVICE_WALLPAPER_SIZES } from "@/lib/device-wallpaper-sizes";
import { GRADIENT_PALETTES, SOLID_PALETTE } from "@/lib/wallpaper-presets";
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
  it("validates manufacturer size targets and curated palettes", () => {
    for (const model of DEVICE_WALLPAPER_SIZES) {
      expect(validOutput(model)).toBe(true);
      expect(model.source.startsWith("https://")).toBe(true);
    }
    expect(SOLID_PALETTE.every(isHexColor)).toBe(true);
    expect(GRADIENT_PALETTES.every(p => isHexColor(p.first) && isHexColor(p.second) && p.angle >= 0 && p.angle <= 360)).toBe(true);
  });
  it("validates color inputs and matches CSS gradient directions", () => {
    expect(isHexColor("#aabbcc")).toBe(true);
    expect(isHexColor("url(https://example.com)")).toBe(false);
    expect(gradientEndpoints(100, 200, 0)).toEqual({x0: 50, y0: 200, x1: 50, y1: 0});
    const p = gradientEndpoints(100, 200, 90);
    expect(p.x0).toBeCloseTo(0); expect(p.x1).toBeCloseTo(100);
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
    for (const locale of routing.locales) for (const path of ["/wallpaper-size", "/gradient-wallpaper-generator", "/solid-color-wallpaper-generator"]) {
      expect(urls.has(absoluteLocaleUrl(locale, path))).toBe(true);
    }
  });
});

describe("curated search landing pages",()=>{
  it("publishes substantial, rights-cleared nature and dark collections in all seven languages",()=>{
    const urls=new Set(sitemap().map(x=>x.url));
    for(const slug of ["nature","dark"]){
      const collection=getCollection(slug);
      expect(collection,slug).not.toBeNull();
      const works=getCollectionWallpapers(collection!);
      expect(works.length,slug).toBeGreaterThanOrEqual(8);
      expect(works.some(w=>w.id===collection!.coverId)).toBe(true);
      expect(works.every(w=>w.canPubliclyDisplay&&w.canOfferDownload&&!!w.image)).toBe(true);
      for(const locale of routing.locales)expect(urls.has(absoluteLocaleUrl(locale,"/wallpapers/collections/"+slug))).toBe(true);
    }
  });
});

it("publishes only native tablet and exact 1920x1080 originals",()=>{
 for(const slug of ["tablet","1920x1080"]){
  const collection=getCollection(slug);expect(collection,slug).not.toBeNull();
  const works=getCollectionWallpapers(collection!);expect(works.length).toBeGreaterThanOrEqual(8);
  for(const w of works){expect(w.canOfferDownload&&w.canPubliclyDisplay&&!!w.image).toBe(true);
   if(slug==="tablet")expect(w.nativeDevices).toContain("tablet");
   else expect([w.width,w.height]).toEqual([1920,1080]);
  }
 }
});

import { describe, expect, it } from "vitest";
import sharp from "sharp";
import sitemap from "@/app/sitemap";
import { routing } from "@/i18n/routing";
import { absoluteLocaleUrl } from "@/lib/seo";
import {
  WALLPAPER_COLLECTIONS, collectionGroups, collectionsForWallpaper, getCollectionWallpapers, galleryStyleHref,
} from "@/lib/collections";
import {
  PRESET_WALLPAPERS, PUBLIC_WALLPAPERS, STYLE_SPOTLIGHT,
} from "@/lib/wallpapers";
import { galleryFilters, pixelQuery } from "@/lib/gallery-filters";
import { wallpaperSeo } from "@/lib/wallpaper-seo";

describe("free wallpaper discovery", () => {
  it("keeps dimensions consistent with each downloadable original", async () => {
    for (const item of PUBLIC_WALLPAPERS) {
      if (!item.canOfferDownload || !item.image?.startsWith("/")) continue;
      const { width, height } = await sharp(`public${item.image}`).metadata();
      expect([item.width, item.height], item.id).toEqual([width, height]);
    }
  });

  it("only lists cleared works, once each, in nonempty native groups", () => {
    const urls = new Set(sitemap().map((item) => item.url));
    expect(WALLPAPER_COLLECTIONS.map((c) => c.slug)).toEqual(
      expect.arrayContaining(["dreamcore", "anime", "sci-fi", "cyberpunk", "phone", "desktop"])
    );
    for (const collection of WALLPAPER_COLLECTIONS) {
      const items = getCollectionWallpapers(collection);
      expect(items.length).toBeGreaterThanOrEqual(8);
      const groups = collectionGroups(collection);
      for (const group of groups) {
        expect(group.works.length).toBeGreaterThan(0);
        for (const item of group.works) {
          expect(item.nativeDevices).toContain(group.id);
          expect(collectionsForWallpaper(item)).toContain(collection);
          expect(item.canOfferDownload && item.canPubliclyDisplay && !!item.image).toBe(true);
        }
      }
      expect(groups.flatMap((group) => group.works.map((item) => item.id)).sort())
        .toEqual(items.map((item) => item.id).sort());
      for (const locale of routing.locales) {
        expect(urls.has(absoluteLocaleUrl(locale, `/wallpapers/collections/${collection.slug}`))).toBe(true);
      }
    }
  });

  it("collects galaxy artwork across styles without equating all science fiction with space", () => {
    const collection = WALLPAPER_COLLECTIONS.find(c => c.slug === "space")!;
    const ids = getCollectionWallpapers(collection).map(w => w.id);
    expect(ids).toEqual(expect.arrayContaining(["nebula-drift", "astral-drift", "b2-galaxy-river-mountain"]));
    expect(ids).not.toContain("hypercar-scifi-city");
    expect(ids).not.toContain("deep-sea-glow-cosmos");
  });

  it("sends spotlights to matching collections or valid gallery filters", () => {
    for (const { style } of STYLE_SPOTLIGHT) {
      const path = galleryStyleHref(style.id);
      if (path.startsWith("/wallpapers/collections/")) {
        expect(WALLPAPER_COLLECTIONS.some((item) => item.slug === style.id)).toBe(true);
      } else {
        expect(path).toBe(`/wallpapers?style=${style.id}`);
        expect(galleryFilters(new URLSearchParams(path.split("?")[1])).style).toBe(style.id);
      }
    }
  });

  it("accepts native dimensions and bounds arbitrary URL filters", () => {
    for (const q of ["1920X1080", "1920 × 1080", "1920 x 1080px"]) {
      expect(pixelQuery(q)).toBe("1920x1080");
    }
    expect(pixelQuery("1920 × 1080 / 4K")).toBeNull();
    const filters = galleryFilters(new URLSearchParams({ device: "bad", style: "__proto__", q: "q".repeat(1000) }));
    expect(filters).toEqual({ device: "all", style: null, query: "q".repeat(80) });
    expect(galleryFilters(new URLSearchParams("device=tablet")).device).toBe("tablet");
  });

  it("keeps the editorial pilots localized and tied to the original pixel sizes", () => {
    const pilot = PUBLIC_WALLPAPERS.filter((item) => wallpaperSeo("en", item));
    expect(pilot).toHaveLength(12);
    const korean = PUBLIC_WALLPAPERS.filter((item) => wallpaperSeo("ko", item));
    expect(korean.map((item) => item.id)).toEqual(["b2-dreamcore-doorfield"]);
    for (const item of pilot) {
      expect(wallpaperSeo("en", item)?.description).toContain(`${item.width} × ${item.height}`);
      expect(wallpaperSeo("en", { ...item, canOfferDownload: false })).toBeNull();
    }
    for (const item of PRESET_WALLPAPERS) {
      if (!item.image) expect(wallpaperSeo("en", item)).toBeNull();
      expect(wallpaperSeo("ja", item)).toBeNull();
    }
  });
});

import { describe, expect, it } from "vitest";
import { sourceRect, validOutput } from "@/lib/wallpaper-crop";
import { shareImages } from "@/lib/share-metadata";
import { getCollectionWallpapers, WALLPAPER_COLLECTIONS } from "@/lib/collections";
import { getRelatedWallpapers, PUBLIC_WALLPAPERS } from "@/lib/wallpapers";
import { SITE_URL } from "@/lib/seo";

describe("wallpaper resizer", () => {
  const input = { width: 1920, height: 1080 };
  it("preserves the complete image at native size", () => {
    expect(sourceRect(input, input, 50, 50, 1)).toEqual({ ...input, x: 0, y: 0, enlarged: false });
  });
  it("moves a portrait crop across the full width without stretching", () => {
    const portrait = { width: 1080, height: 1920 };
    const left = sourceRect(input, portrait, 0, 100, 1);
    const right = sourceRect(input, portrait, 100, 0, 1);
    expect(left.width / left.height).toBeCloseTo(9 / 16);
    expect([left.x, left.y, left.height, left.enlarged]).toEqual([0, 0, 1080, true]);
    expect(right.x + right.width).toBeCloseTo(1920);
  });
  it("handles extreme positions and zoom without going beyond the source", () => {
    const crop = sourceRect(input, { width: 320, height: 320 }, -30, 125, 2);
    expect(crop).toEqual({ x: 0, y: 540, width: 540, height: 540, enlarged: false });
  });
  it("bounds the canvas allocation", () => {
    expect(validOutput({ width: 3840, height: 2160 })).toBe(true);
    for (const width of [0, -1, 63, 256.9, 4097, NaN, Infinity]) {
      expect(validOutput({ width, height: 1920 })).toBe(false);
    }
    expect(validOutput({ width: 4096, height: 4096 })).toBe(false);
  });
});

describe("public sharing", () => {
  it("only picks a verified downloadable landscape belonging to the collection", () => {
    expect(WALLPAPER_COLLECTIONS.some((c) => c.slug === "night")).toBe(true);
    for (const collection of WALLPAPER_COLLECTIONS) {
      const items = getCollectionWallpapers(collection);
      const cover = shareImages(collection.coverId, items).images?.[0];
      const eligible = items.filter((item) => item.canPubliclyDisplay && item.canOfferDownload
        && item.image?.startsWith("/images/") && item.width > item.height && item.width >= 800);
      const preferred = eligible.find((item) => item.id === collection.coverId);
      if (eligible.length === 0) {
        expect(cover, collection.slug).toBeUndefined();
        continue;
      }
      expect(cover, collection.slug).toBeDefined();
      const work = eligible.find((item) => SITE_URL + item.image === cover?.url);
      expect(work, collection.slug).toBeDefined();
      if (preferred) expect(work?.id).toBe(preferred.id);
      expect(cover, collection.slug).toMatchObject({
        url: SITE_URL + work!.image, width: work!.width, height: work!.height,
      });
    }
  });
  it("drops withdrawn or display-only artwork, including in the fallback", () => {
    const work = PUBLIC_WALLPAPERS.find((w) => w.id === "stillwater-night")!;
    expect(shareImages(work.id, [{ ...work, canPubliclyDisplay: false }])).toEqual({});
    expect(shareImages(work.id, [{ ...work, canOfferDownload: false }])).toEqual({});
    expect(shareImages(work.id, [])).toEqual({});
  });
  it("prioritizes other free works of the same style and device", () => {
    const peers = getRelatedWallpapers("b2-magic-forest-well", 2);
    expect(peers).toHaveLength(2);
    for (const work of peers) {
      expect(work.id).not.toBe("b2-magic-forest-well");
      expect(work.canOfferDownload).toBe(true);
      expect(work.styleId).toBe("dreamcore");
      expect(work.nativeDevices[0]).toBe("phone");
    }
  });
});

import { PUBLIC_WALLPAPERS, styleCategoryOf, type PresetWallpaper } from "@/lib/wallpapers";
import type { StyleCategory, StyleId } from "@/lib/styles";
import { DEVICE_ORDER } from "@/lib/media";

/**
 * Each landing page must have at least eight matching downloadable works.
 * Groups come from the original dimensions. Curated cross-style
 * picks keep their primary art style and go through the same rights checks.
 */
export interface WallpaperCollection {
  /** URL segment under /wallpapers/collections/. Stable — never rename lightly. */
  slug: string;
  /** Style ids whose cleared artwork belongs to this collection. */
  styleIds?: readonly StyleId[];
  relatedIds?: readonly string[];
  /** Style families (styleCategoryOf) whose cleared artwork belongs here. */
  styleFamilies?: readonly StyleCategory[];
}

const candidates: readonly WallpaperCollection[] = [
  { slug: "dreamcore", styleIds: ["dreamcore"] },
  { slug: "anime", styleFamilies: ["anime"] },
  { slug: "sci-fi", styleIds: ["sci-fi"] },
  {
    slug: "cyberpunk",
    styleIds: ["cyberpunk"],
    // Neon city scenes from the mecha, racing and pixel art sets.
    relatedIds: ["mecha-girl-neon-city", "hypercar-scifi-city", "pixel-rainy-city"],
  },
];

export const WALLPAPER_COLLECTIONS = candidates.filter(
  (collection) => getCollectionWallpapers(collection).length >= 8
);

/** Collection lookup by URL slug. */
export function getCollection(slug: string): WallpaperCollection | null {
  return WALLPAPER_COLLECTIONS.find((entry) => entry.slug === slug) ?? null;
}

function matches(collection: WallpaperCollection, wallpaper: PresetWallpaper) {
  if (!wallpaper.canPubliclyDisplay || !wallpaper.canOfferDownload || !wallpaper.image) return false;
  if (collection.relatedIds?.includes(wallpaper.id)) return true;
  if (collection.styleIds?.includes(wallpaper.styleId)) return true;
  const family = styleCategoryOf(wallpaper.styleId);
  return !!family && !!collection.styleFamilies?.includes(family);
}

/** All public wallpapers belonging to a collection, in seed order. */
export function getCollectionWallpapers(collection: WallpaperCollection) {
  return PUBLIC_WALLPAPERS.filter((wallpaper) => matches(collection, wallpaper));
}

/** Detail navigation and gallery search use the same membership as the landing page. */
export function collectionsForWallpaper(wallpaper: PresetWallpaper) {
  return WALLPAPER_COLLECTIONS.filter((collection) => matches(collection, wallpaper));
}

export function galleryStyleHref(style: StyleId): string {
  const collection = WALLPAPER_COLLECTIONS.find(
    (item) => item.slug === style
  );
  return collection
    ? `/wallpapers/collections/${collection.slug}`
    : `/wallpapers?style=${encodeURIComponent(style)}`;
}

/** Omit empty groups. Never imply that a crop is another original. */
export function collectionGroups(collection: WallpaperCollection) {
  const items = getCollectionWallpapers(collection);
  return DEVICE_ORDER.map((device) => ({
    id: device,
    works: items.filter((item) => item.nativeDevices.includes(device)),
  })).filter((group) => group.works.length > 0);
}

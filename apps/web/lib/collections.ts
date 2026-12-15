import { PUBLIC_WALLPAPERS, styleCategoryOf, type PresetWallpaper } from "@/lib/wallpapers";
import type { StyleCategory, StyleId } from "@/lib/styles";
import { wallpaperTags } from "@/lib/wallpaper-discovery";
import { DEVICE_ORDER, type DeviceCategory } from "@/lib/media";

/**
 * Each landing page must have at least eight matching downloadable works.
 * Groups come from the original dimensions. Curated cross-style
 * picks keep their primary art style and go through the same rights checks.
 */
export interface WallpaperCollection {
  /** URL segment under /wallpapers/collections/. Stable — never rename lightly. */
  slug: string;
  coverId?: string;
  device?: DeviceCategory;
  /** Maintained editorial tags allow approved future imports to join automatically. */
  tag?: ReturnType<typeof wallpaperTags>[number];
  /** Exact original file dimensions; no resize or inferred resolution. */
  exactSize?: {width:number;height:number};
  /** Style ids whose cleared artwork belongs to this collection. */
  styleIds?: readonly StyleId[];
  relatedIds?: readonly string[];
  /** Style families (styleCategoryOf) whose cleared artwork belongs here. */
  styleFamilies?: readonly StyleCategory[];
}

const candidates: readonly WallpaperCollection[] = [
  { slug: "phone", device: "phone" },
  { slug: "desktop", device: "desktop" },
  { slug: "tablet", device: "tablet" },
  { slug: "1920x1080", exactSize: {width:1920,height:1080} },
  {
    slug: "nature", coverId: "forest-rays",
    styleIds: ["nature", "mountain-lake", "deep-ocean", "aurora-nights", "macro-nature"],
    relatedIds: ["dawn-lake", "poppy-field"],
  },
  {
    slug: "dark", coverId: "gothic-castle-moonlight",
    styleIds: ["dark", "gothic-horror", "dark-fantasy", "supernatural-horror"],
  },
  { slug: "space", coverId: "nebula-drift", tag: "space" },
  { slug: "dreamcore", coverId: "b2-magic-forest-clearing", styleIds: ["dreamcore"] },
  { slug: "anime", coverId: "b2-anime-festival-night", styleFamilies: ["anime"] },
  { slug: "sci-fi", coverId: "b2-galaxy-river-mountain", styleIds: ["sci-fi"] },
  {
    slug: "cyberpunk", coverId: "tokyo-neon-rain-night",
    styleIds: ["cyberpunk"],
    // Neon city scenes from the mecha, racing and pixel art sets.
    relatedIds: ["mecha-girl-neon-city", "hypercar-scifi-city", "pixel-rainy-city"],
  },
  {
    slug: "night",
    coverId: "stillwater-night",
    relatedIds: [
      "stillwater-dawn", "stillwater-night", "gothic-castle-moonlight",
      "b2-galaxy-cliff-temple", "b2-galaxy-river-mountain", "impasto-night",
      "mystic-girl-night-sky", "mirror-desert", "quiet-bridge", "pixel-skyline",
      "sakura-nights", "retro-motel-alien-sky", "anime-bedroom-cityscape",
      "b2-cyber-nightmarket",
    ],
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
  if (collection.exactSize) return wallpaper.width===collection.exactSize.width && wallpaper.height===collection.exactSize.height;
  if (collection.device) return wallpaper.nativeDevices.includes(collection.device);
  if (collection.tag && wallpaperTags(wallpaper.id).includes(collection.tag)) return true;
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

/** Rank related collections by real shared downloadable works, excluding self. */
export function relatedCollections(collection:WallpaperCollection,limit=4){
 const ids=new Set(getCollectionWallpapers(collection).map(w=>w.id));
 return WALLPAPER_COLLECTIONS.filter(x=>x.slug!==collection.slug).map(x=>({collection:x,shared:getCollectionWallpapers(x).filter(w=>ids.has(w.id)).length})).filter(x=>x.shared>0).sort((a,b)=>b.shared-a.shared).slice(0,limit);
}

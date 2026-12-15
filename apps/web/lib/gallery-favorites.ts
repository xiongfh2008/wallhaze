import { PUBLIC_WALLPAPERS } from "@/lib/wallpapers";
import { getPublicLiveWallpaper } from "@/lib/public-live-wallpapers";
import { MEDIA_RIGHTS, type MediaRightsRecord } from "@/lib/media-rights";
import { favoriteKeyOf, type FavoriteInput } from "@/lib/favorites";
import { SITE_URL } from "@/lib/seo";

/** Stored IDs are hints, not rights grants. Resolve current public originals only. */
export function savedGalleryWallpaper(id: string | null) {
  const work = PUBLIC_WALLPAPERS.find(w => w.id === id);
  if (!work?.image || !work.canOfferDownload || !work.canPubliclyDisplay || work.reviewStatus !== "verified") return null;
  // Some gallery seeds use the registered style original. Membership and
  // current per-file rights are required regardless of which folder owns it.
  if (!/^\/images\/(?:wallpapers|styles)\/[a-z0-9-]+\.(?:jpe?g|png|webp)$/i.test(work.image)) return null;
  const approved = MEDIA_RIGHTS.some(r => r.path === work.image && r.reviewStatus === "verified" && r.publiclyAccessible && r.canPubliclyDisplay && r.canOfferDownload);
  return approved ? work : null;
}
export function galleryFavoriteInput(id: string): FavoriteInput | null {
  const work = savedGalleryWallpaper(id);
  if (!work?.image) return null;
  const imageUrl = SITE_URL + work.image;
  return {key:favoriteKeyOf("gallery",id,imageUrl),source:"gallery",sourceId:id,title:work.title,imageUrl,styleId:work.styleId,device:null,width:work.width,height:work.height};
}

/** Stored IDs are hints: both video and poster must remain approved. */
export function savedLiveWallpaper(id: string | null, rights: readonly MediaRightsRecord[] = MEDIA_RIGHTS) {
  return id ? getPublicLiveWallpaper(id, rights) : null;
}
export function liveFavoriteInput(id: string): FavoriteInput | null {
  const work = savedLiveWallpaper(id);
  if (!work) return null;
  const imageUrl = SITE_URL + work.poster;
  return {key:favoriteKeyOf("live-gallery",id,imageUrl),source:"live-gallery",sourceId:id,title:work.source.title,imageUrl,styleId:work.styleId,device:null,width:work.width,height:work.height};
}

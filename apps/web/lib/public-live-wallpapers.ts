import { LIVE_DEMOS, type LiveDemo } from "@/lib/live-demos";
import { MEDIA_RIGHTS, type MediaRightsRecord } from "@/lib/media-rights";

/** Gallery only: archived or withdrawn assets never become visible or downloadable. */
export function publicLiveWallpapers(rights: readonly MediaRightsRecord[] = MEDIA_RIGHTS): LiveDemo[] {
  return LIVE_DEMOS.filter(demo => {
    const video = rights.find(r => r.path === demo.video);
    const poster = rights.find(r => r.path === demo.poster);
    return video?.reviewStatus === "verified" && video.publiclyAccessible && video.canPubliclyDisplay && video.canOfferDownload && video.mime === "video/mp4"
      && poster?.reviewStatus === "verified" && poster.publiclyAccessible && poster.canPubliclyDisplay;
  });
}

export const LIVE_GROUPS = ["fantasy", "anime", "future"] as const;
export type LiveGroup = typeof LIVE_GROUPS[number];
const groups: Record<string, LiveGroup> = {
  "haunted-manor": "fantasy", "dragon-realm": "fantasy",
  "sakura-night-anime": "anime", "mecha-awakening": "anime",
  "seoul-neon-rain": "future", "interstellar-frontier": "future",
};
export function liveGroup(id: string): LiveGroup | null { return groups[id] ?? null; }
export function getPublicLiveWallpaper(id: string, rights: readonly MediaRightsRecord[] = MEDIA_RIGHTS): LiveDemo | null {
  return publicLiveWallpapers(rights).find(item => item.id === id) ?? null;
}

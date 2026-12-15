/** @vitest-environment jsdom */
import { beforeEach, afterEach, describe, it, expect, vi } from "vitest";
import { galleryFavoriteInput, savedGalleryWallpaper, liveFavoriteInput, savedLiveWallpaper } from "@/lib/gallery-favorites";
import { getFavoritesSnapshot, subscribeFavorites, toggleFavorite, removeFavorite } from "@/lib/favorites";
import { PUBLIC_WALLPAPERS } from "@/lib/wallpapers";
import { MEDIA_RIGHTS } from "@/lib/media-rights";
import { favoriteKeyOf } from "@/lib/favorites";

describe("saved public wallpapers", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());
  it("resolves only current cleared originals and never trusts an arbitrary stored URL", () => {
    const item=PUBLIC_WALLPAPERS.find(w=>savedGalleryWallpaper(w.id));
    expect(item).toBeDefined();
    expect(galleryFavoriteInput(item!.id)?.imageUrl).toBe("https://wallhaze.com"+item!.image);
    expect(savedGalleryWallpaper("unknown")).toBeNull();
    expect(galleryFavoriteInput("https://example.org/fake")).toBeNull();
  });
  it("saves without an account, deduplicates and removes by stable ID", () => {
    const item=PUBLIC_WALLPAPERS.find(w=>savedGalleryWallpaper(w.id))!;
    const input=galleryFavoriteInput(item.id)!;
    const listener=vi.fn(),unsubscribe=subscribeFavorites(listener);
    try {
      expect(toggleFavorite(input)).toBe("added");
      expect(getFavoritesSnapshot()).toHaveLength(1);
      expect(toggleFavorite(input)).toBe("removed");
      expect(getFavoritesSnapshot()).toHaveLength(0);
      expect(toggleFavorite(input)).toBe("added");
      expect(removeFavorite(getFavoritesSnapshot()[0].id)).toBe(true);
      expect(listener).toHaveBeenCalledTimes(4);
    } finally { unsubscribe(); }
  });
  it("resolves every downloadable gallery ID, including shared style originals", () => {
    const items = PUBLIC_WALLPAPERS.filter(w => w.canOfferDownload && w.image);
    expect(items.some(w => w.image?.startsWith("/images/styles/"))).toBe(true);
    for (const work of items) expect(savedGalleryWallpaper(work.id)?.image, work.id).toBe(work.image);
  });

  it("invalidates the cached view on a cross-tab storage event", () => {
    const unsubscribe=subscribeFavorites(()=>{});
    try {
      const input=galleryFavoriteInput(PUBLIC_WALLPAPERS.find(w=>savedGalleryWallpaper(w.id))!.id)!;
      toggleFavorite(input);
      expect(getFavoritesSnapshot()).toHaveLength(1);
      localStorage.clear();
      window.dispatchEvent(new StorageEvent("storage",{key:null}));
      expect(getFavoritesSnapshot()).toHaveLength(0);
    } finally {unsubscribe();}
  });
});

describe("saved public live wallpapers", () => {
  beforeEach(() => localStorage.clear());
  it("uses a separate media key and can remove a saved video", () => {
    const work = savedLiveWallpaper("haunted-manor")!;
    const input = liveFavoriteInput(work.id)!;
    expect(input.imageUrl).toBe("https://wallhaze.com"+work.poster);
    expect(input.key).toBe("live-gallery:"+work.id);
    expect(favoriteKeyOf("gallery",work.id,input.imageUrl)).not.toBe(input.key);
    const stop = subscribeFavorites(()=>{});
    try {
      expect(toggleFavorite(input)).toBe("added");
      expect(getFavoritesSnapshot()[0].source).toBe("live-gallery");
      expect(toggleFavorite(input)).toBe("removed");
      expect(getFavoritesSnapshot()).toHaveLength(0);
    } finally { stop(); }
  });
  it("rejects missing or withdrawn media, including a withdrawn poster", () => {
    const work = savedLiveWallpaper("haunted-manor")!;
    expect(savedLiveWallpaper("unknown")).toBeNull();
    expect(savedLiveWallpaper(work.id, MEDIA_RIGHTS.filter(r=>r.path!==work.poster))).toBeNull();
    expect(savedLiveWallpaper(work.id, MEDIA_RIGHTS.map(r=>r.path===work.video?{...r,canOfferDownload:false}:r))).toBeNull();
    expect(liveFavoriteInput("https://example.org/video")).toBeNull();
  });
});

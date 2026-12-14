/** @vitest-environment jsdom */
import { beforeEach, afterEach, describe, it, expect, vi } from "vitest";
import { galleryFavoriteInput, savedGalleryWallpaper } from "@/lib/gallery-favorites";
import { getFavoritesSnapshot, subscribeFavorites, toggleFavorite, removeFavorite } from "@/lib/favorites";
import { PUBLIC_WALLPAPERS } from "@/lib/wallpapers";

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

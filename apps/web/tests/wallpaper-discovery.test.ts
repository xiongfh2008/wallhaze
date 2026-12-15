import { describe, expect, it } from "vitest";
import { EMPTY_FACETS, FACETS, matchesFacets, wallpaperTags, publicReleaseDate, sortDocumentedReleases } from "@/lib/wallpaper-discovery";
import { PUBLIC_WALLPAPERS } from "@/lib/wallpapers";
describe("wallpaper editorial discovery", () => {
  it("combines filters without treating unknown metadata as a match", () => {
    expect(matchesFacets("tokyo-neon-rain-night", {...EMPTY_FACETS, color: "purple", scene: "rain"})).toBe(true);
    expect(matchesFacets("tokyo-neon-rain-night", {...EMPTY_FACETS, color: "purple", scene: "ocean"})).toBe(false);
    expect(matchesFacets("unknown", EMPTY_FACETS)).toBe(true);
    expect(matchesFacets("unknown", {...EMPTY_FACETS, mood: "dreamy"})).toBe(false);
    expect(wallpaperTags("__proto__")).toEqual([]);
    const valid = new Set(Object.values(FACETS).flat());
    for (const wallpaper of PUBLIC_WALLPAPERS) {
      expect(wallpaperTags(wallpaper.id).length, wallpaper.id).toBeGreaterThan(0);
      expect(wallpaperTags(wallpaper.id).every(tag => valid.has(tag))).toBe(true);
    }
  });
  it("sorts documented releases without fabricating dates", () => {
    const items = [{id:"unknown"}, {id:"color-burst-puppy"}, {id:"one-bright-step"}];
    expect(sortDocumentedReleases(items).map(item => item.id)).toEqual(["one-bright-step","color-burst-puppy","unknown"]);
    expect(publicReleaseDate("unknown")).toBeNull();
    expect(items[0].id).toBe("unknown");
  });
});

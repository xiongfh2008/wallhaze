import { describe, expect, it } from "vitest";
import { authSwitchHref, localizePath, safeNextPath } from "@/lib/auth/return-to";
import { galleryParams, PAGE_SIZE, readGalleryView, withGalleryQuery } from "@/lib/gallery-view";
import { publicLiveWallpapers } from "@/lib/public-live-wallpapers";
import { readCropSettings, cropQuery } from "@/lib/wallpaper-presets";
import { sourceRect } from "@/lib/wallpaper-crop";
import { PUBLIC_WALLPAPERS } from "@/lib/wallpapers";
import { matchesFacets } from "@/lib/wallpaper-discovery";
import { routing } from "@/i18n/routing";

describe("visitor links", () => {
  it("restores the exact phone search and sort without sharing unrelated parameters", () => {
    const view = readGalleryView("?color=blue&scene=night&mood=dreamy&sort=name&device=phone&media=static&utm_source=private");
    const matches = PUBLIC_WALLPAPERS.filter(w => w.nativeDevices.includes("phone") && matchesFacets(w.id, view.facets));
    expect(matches.length).toBeGreaterThanOrEqual(2);
    expect(view).toMatchObject({ device: "phone", mode: "static", sort: "name",
      facets: { color: "blue", scene: "night", mood: "dreamy" } });
    const link = withGalleryQuery("/zh/wallpapers", view);
    expect(link).not.toContain("private");
    expect(readGalleryView(link.split("?")[1])).toEqual(view);
  });

  it.each(["?q=anime&device=phone", "?q=星际之门&media=all", "?page=2&sort=featured", "?media=live&device=tablet",
    "?style=" + PUBLIC_WALLPAPERS[0].styleId])("round trips %s", search => {
    const view = readGalleryView(search);
    expect(readGalleryView(galleryParams(view).toString())).toEqual(view);
  });

  it("rejects unknown facets and bounds pagination and input length", () => {
    const view = readGalleryView("?color=night&scene=blue&mood=broken&category=bad&style=bad&page=333&sort=bad&q=" + "x".repeat(200));
    expect(view).toMatchObject({ facets: { color: "", scene: "", mood: "" }, category: "all", style: null,
      sort: "default", visibleCount: PAGE_SIZE, query: "x".repeat(80) });
    expect(readGalleryView("?page=2").visibleCount).toBe(PAGE_SIZE * 2);
  });

  it("reproduces the same public crop without including local files", () => {
    const settings = { width: 1920, height: 1080, zoom: 165, x: 15, y: 75, clock: false };
    const params = new URLSearchParams(cropQuery("b2-interstellar-gate", settings));
    const loaded = readCropSettings(params)!;
    expect(params.get("art")).toBe("b2-interstellar-gate");
    expect(loaded).toEqual(settings);
    const src = { width: 1080, height: 1920 };
    expect(sourceRect(src, loaded, loaded.x, loaded.y, loaded.zoom / 100))
      .toEqual(sourceRect(src, settings, 15, 75, 1.65));
    expect(cropQuery(undefined, settings)).toBe("");
    expect(cropQuery("file:///private.jpg", settings)).toBe("");
    expect(cropQuery("b2-interstellar-gate", { ...settings, height: 0 })).toBe("");
  });

  it("keeps a portrait clock preference and ignores invalid sizing or offsets", () => {
    expect(readCropSettings(new URLSearchParams("w=1080&h=1920&clock=0&x=-1&y=101&zoom=0")))
      .toEqual({ width: 1080, height: 1920, x: 50, y: 50, zoom: 100, clock: false });
    expect(readCropSettings(new URLSearchParams("w=4096&h=4096"))).toBeNull();
  });

  it("preserves the intended destination across two login / signup round trips", () => {
    let next = "/credits";
    for (const mode of ["signup", "login", "signup", "login"] as const) {
      next = safeNextPath(new URL(authSwitchHref(mode, next), "https://test.invalid").searchParams.get("next"));
      expect(localizePath("zh", next)).toBe("/zh/credits");
    }
    for (const bad of ["//other.test", "/\\other.test", "/zh/login", "/signup#here", "/login/foo"]) {
      expect(authSwitchHref("signup", bad)).toBe("/signup");
    }
  });

  it.each(routing.locales)("uses consistent public video titles and localized controls in %s", async locale => {
    const { default: messages } = await import("../messages/" + locale + ".json");
    for (const demo of publicLiveWallpapers()) {
      expect(messages.liveGallery[demo.id]).toBeTruthy();
      expect(messages.gallery.liveDemos[demo.id].title).toBe(messages.liveGallery[demo.id]);
      expect(demo.video.endsWith("/" + demo.id + ".mp4")).toBe(true);
      expect(demo.source.aiGenerated).toBe(true);
    }
    expect(messages.liveStudio.demoNote).not.toContain("CC0");
    for (const label of [messages.gallery.filters, messages.gallery.noLiveDevice, messages.sharing.settings,
      messages.sharing.results, messages.sharing.tool, messages.ui.fullscreen, messages.ui.exitFullscreen,
      messages.liveStudio.manualTarget, messages.liveStudio.targetSummary]) expect(label).toBeTruthy();
  });
});

import { describe, expect, it } from "vitest";
import { PUBLIC_WALLPAPERS, PRESET_WALLPAPERS, publicGalleryReference, resolveCreateSimilarVariant } from "@/lib/wallpapers";
import { parseStudioRestore, buildCreateSimilarHref } from "@/lib/studio/restore";

describe("reference-inspired creation", () => {
  it("resolves original downloadable art only", () => {
    const works = PUBLIC_WALLPAPERS.filter(w => publicGalleryReference(w.id));
    expect(works.length).toBeGreaterThan(20);
    for (const work of works) {
      expect(resolveCreateSimilarVariant(work.id, "reference")?.prompt.length).toBeLessThanOrEqual(450);
      const href = buildCreateSimilarHref({wallpaperId: work.id, variantId: "reference", device: "phone", ratio: "9:16", ref: work.image!});
      expect(href).not.toBeNull();
      const restored = parseStudioRestore(new URL(href!, "https://wallhaze.com").searchParams);
      expect(restored.ref).toBe(work.image);
      expect(restored.createSimilar?.variantId).toBe("reference");
    }
    for (const w of PRESET_WALLPAPERS.filter(w => !publicGalleryReference(w.id))) expect(resolveCreateSimilarVariant(w.id, "reference")).toBeNull();
  });
  it("ignores arbitrary reference paths and binds structured references to their own asset", () => {
    expect(parseStudioRestore(new URLSearchParams("ref=/images/wallpapers/../../private.jpg")).ref).toBeNull();
    const work = PUBLIC_WALLPAPERS.find(w => publicGalleryReference(w.id))!;
    const params = new URLSearchParams({wallpaper: work.id, variant: "reference", ref: "/images/wallpapers/other.jpg"});
    expect(parseStudioRestore(params).ref).toBe(work.image);
    expect(buildCreateSimilarHref({wallpaperId: work.id, variantId:"reference", device:"phone", ratio:"9:16", ref:"/images/wallpapers/other.jpg"})).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { PUBLIC_WALLPAPERS, CREATE_SIMILAR_VARIANTS, GENERIC_REFERENCE_VARIANT, publicGalleryReference } from "@/lib/wallpapers";
import { DEVICE_PRESET_RATIO, type HistoryDevice } from "@/lib/sizes";
import { deviceCreationHref } from "@/lib/studio/device-creation";
import { parseStudioRestore } from "@/lib/studio/restore";

describe("device creation entry", () => {
  it("offers independent valid targets for cleared downloadable artwork", () => {
    const works = PUBLIC_WALLPAPERS.filter(w => w.canOfferDownload && w.image);
    expect(works.length).toBeGreaterThan(0);
    for (const work of works) for (const device of Object.keys(DEVICE_PRESET_RATIO) as HistoryDevice[]) {
      const target = deviceCreationHref(work.id, device);
      expect(target).not.toBeNull();
      const url = new URL(target!.href, "https://wallhaze.com");
      expect(url.pathname).toBe("/studio");
      const request = parseStudioRestore(url.searchParams);
      expect(request.device).toBe(device);
      expect(request.ratio).toBe(DEVICE_PRESET_RATIO[device]);
      expect(request.prompt).toBeNull();
      if (publicGalleryReference(work.id)) expect(target!.mode).toBe("similar");
      if (target!.mode === "similar") {
        expect(request.createSimilar?.wallpaperId).toBe(work.id);
        expect(request.createSimilar?.variantId).toBe((CREATE_SIMILAR_VARIANTS[work.id]?.[0] ?? GENERIC_REFERENCE_VARIANT).id);
        expect(request.ref).toBe(work.image);
      } else {
        expect(request.styleId).toBe(work.styleId);
        expect(request.ref).toBeNull();
      }
    }
  });
  it("never offers an unknown artwork", () => {
    expect(deviceCreationHref("unknown-wallpaper", "phone")).toBeNull();
  });
});

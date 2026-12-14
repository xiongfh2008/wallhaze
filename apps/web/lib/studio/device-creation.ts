import { PUBLIC_WALLPAPERS, CREATE_SIMILAR_VARIANTS, GENERIC_REFERENCE_VARIANT } from "@/lib/wallpapers";
import { DEVICE_PRESET_RATIO, type HistoryDevice } from "@/lib/sizes";
import { buildCreateSimilarHref, buildStudioRestoreHref } from "@/lib/studio/restore";

/** Explicit navigation only: each device is a separate optional paid creation. */
export function deviceCreationHref(wallpaperId: string, device: HistoryDevice) {
  const work = PUBLIC_WALLPAPERS.find(w => w.id === wallpaperId);
  if (!work?.canPubliclyDisplay || !work.canOfferDownload || !work.image) return null;
  const variant = CREATE_SIMILAR_VARIANTS[work.id]?.[0] ?? GENERIC_REFERENCE_VARIANT;
  const ratio = DEVICE_PRESET_RATIO[device];
  const similar = variant && work.image.startsWith("/images/wallpapers/")
    ? buildCreateSimilarHref({ wallpaperId: work.id, variantId: variant.id, device, ratio, ref: work.image })
    : null;
  return similar
    ? { href: similar, mode: "similar" as const }
    : { href: buildStudioRestoreHref({ prompt: "", styleId: work.styleId, device, ratio }), mode: "style" as const };
}

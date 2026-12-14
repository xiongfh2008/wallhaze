import { SITE_URL } from "@/lib/seo";
import { PUBLIC_WALLPAPERS, type PresetWallpaper } from "@/lib/wallpapers";

// Reuse an approved landscape original with its actual dimensions. If an
// artwork is withdrawn, choose another from the same set or omit the card.
export function shareImages(
  preferredId: string | undefined,
  pool: readonly PresetWallpaper[] = PUBLIC_WALLPAPERS,
) {
  const eligible = pool.filter((w) =>
    w.canPubliclyDisplay && w.canOfferDownload && w.image?.startsWith("/images/")
    && w.width > w.height && w.width >= 800
  );
  const work = eligible.find((w) => w.id === preferredId) ??
    eligible.find((w) => w.width / w.height >= 1.65) ?? eligible[0];
  if (!work?.image) return {};
  return { images: [{
    url: SITE_URL + work.image, width: work.width, height: work.height, alt: work.alt,
  }] };
}

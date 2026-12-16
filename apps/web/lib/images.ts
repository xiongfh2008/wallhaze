import { IMAGE_VARIANTS } from "./image-variants.generated";

/**
 * Responsive WebP variants for gallery artwork.
 *
 * scripts/media/build-derivatives.mjs generates `-<WIDTH>.webp` files next
 * to each optimizable source and records them in image-variants.generated.ts,
 * so every srcset candidate here is guaranteed to exist on disk (a missing
 * candidate would 404 at the browser). Originals are untouched: they stay the
 * <img src> fallback, the download assets and the detail-page artwork.
 */
export function webpSrcSet(
  src: string,
  mode: "full" | "preview" = "full"
): string | undefined {
  const entry = IMAGE_VARIANTS[src];
  if (!entry?.widths.length) return undefined;
  const candidates = entry.widths.map(
    (width) => `${variantUrl(src, width)} ${width}w`
  );
  // The source itself is the widest candidate — unless a WebP variant already
  // covers its natural width (then the variant wins: same box, fewer bytes).
  // Keep the multi-megabyte original out of high-DPR thumbnail requests.
  // Preview cards retain it as the <img src> fallback if a derivative fails.
  if (mode === "full" && !entry.widths.includes(entry.natural)) {
    candidates.push(`${src} ${entry.natural}w`);
  }
  return candidates.join(", ");
}

function variantUrl(src: string, width: number): string {
  return src.replace(/\.(jpe?g|png|webp)$/i, `-${width}.webp`);
}

/** Smallest existing derivative for compact recommendation cards. */
export function thumbnailUrl(src: string): string {
  const width = IMAGE_VARIANTS[src]?.widths[0];
  return width ? variantUrl(src, width) : src;
}

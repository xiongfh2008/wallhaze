"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface WallpaperImageProps {
  src?: string;
  alt: string;
  /** Gradient rendered when the image is missing or fails to load. */
  gradient: string;
  className?: string;
  eager?: boolean;
  /** Hint the browser to fetch this image first (LCP candidates only). */
  priority?: boolean;
  /** Responsive WebP candidate list (lib/images.ts webpSrcSet). */
  srcSet?: string;
  /** Intrinsic display width hint for the srcSet selection. */
  sizes?: string;
  /** Intrinsic pixel width of the artwork (reserves the layout box, aids CLS). */
  width?: number;
  /** Intrinsic pixel height of the artwork (reserves the layout box, aids CLS). */
  height?: number;
  /** Optional callback fired when the image fails to load. */
  onError?: () => void;
  /** Optional callback fired once the bitmap has loaded. */
  onLoaded?: () => void;
}

/**
 * Remote artwork with graceful degradation: if the image cannot load,
 * a gradient placeholder with the same footprint is rendered instead.
 */
export default function WallpaperImage({
  src,
  alt,
  gradient,
  className = "",
  eager = false,
  priority = false,
  srcSet,
  sizes,
  width,
  height,
  onError,
  onLoaded,
}: WallpaperImageProps) {
  // Failure state records WHICH src failed: a src change re-derives
  // `failed` (no reset setState needed), so a reused card instance whose
  // previous image failed never hides the next, perfectly valid one.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  // Whether the bitmap has been observed as decoded. Fires the consumer's
  // onLoaded even when the browser finished loading BEFORE React attached
  // the onLoad handler (SSR hydration after the image completed, HTTP-cache
  // hits, bfcache restores). Visibility does not depend on this callback.
  const seenLoaded = useRef(false);
  const failed = src != null && failedSrc === src;

  // A broken derivative should not hide valid artwork. Retry the original
  // once, but never request it twice when it was itself the chosen candidate.
  const [retrySrc, setRetrySrc] = useState<string | null>(null);
  const candidates = retrySrc === src ? undefined : srcSet;
  const handleFailure = useCallback((img: HTMLImageElement) => {
    if (!src) return;
    if (img.srcset && img.currentSrc && img.currentSrc !== img.src) {
      setRetrySrc(src);
      return;
    }
    setFailedSrc(src);
    onError?.();
  }, [src, onError]);

  // Settle check in an effect on every src change: an image that already
  // settled (complete=true — hydration race or cache hit) reports
  // success/failure without an event replay.
  useEffect(() => {
    const img = imgRef.current;
    if (!img || !src) return;
    if (img.complete) {
      if (img.naturalWidth > 0) {
        if (!seenLoaded.current) {
          seenLoaded.current = true;
          onLoaded?.();
        }
      } else {
        // complete with a zero naturalWidth = the load already failed.
        handleFailure(img);
      }
    }
  }, [src, onLoaded, handleFailure]);

  const attachRef = (img: HTMLImageElement | null) => {
    imgRef.current = img;
  };

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`bg-gradient-to-br ${gradient} ${className}`}
      />
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element -- remote artwork URLs, next/image domain config intentionally avoided
    <img
      ref={attachRef}
      src={src}
      alt={alt}
      width={width}
      height={height}
      // The gradient doubles as an in-loading backdrop: until the bitmap is
      // decoded the box shows the style gradient instead of raw black.
      className={`bg-gradient-to-br ${gradient} ${className}`}
      loading={eager ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
      decoding="async"
      srcSet={candidates}
      sizes={candidates ? sizes : undefined}
      onLoad={onLoaded}
      onError={(event) => handleFailure(event.currentTarget)}
    />
  );
}

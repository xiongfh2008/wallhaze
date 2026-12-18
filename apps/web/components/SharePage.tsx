"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { trackGalleryEvent, type GallerySurface } from "@/lib/gallery-events";

type Props = { label?: string; url: string; title: string; surface: GallerySurface; wallpaperId?: string; mediaType?: "image" | "video" };

// Only share canonical URLs or explicitly formatted public filters and presets.
// Never copy arbitrary location parameters, local filenames, or user media.
export default function SharePage({ url, label, title, surface, wallpaperId, mediaType }: Props) {
  const t = useTranslations("sharing");
  const [status, setStatus] = useState<"copied" | "manual" | null>(null);
  async function share() {
    setStatus(null);
    const fields = { surface, wallpaper_id: wallpaperId, ...(mediaType ? {media_type: mediaType} : {}) };
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        trackGalleryEvent("share_native", fields);
        return;
      } catch (e) {
        if (typeof e === "object" && e !== null && "name" in e && e.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setStatus("copied");
      trackGalleryEvent("share_copy", fields);
    } catch {
      setStatus("manual");
    }
  }
  return (
    <div className="max-w-full">
      <button type="button" onClick={share}
        className="inline-flex min-h-10 items-center gap-2 rounded-full border border-white/15 bg-white/[.03] px-4 text-sm text-zinc-200 transition hover:border-violet-300/60 hover:text-white">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="size-4">
          <path d="M12 15V3m-4 4 4-4 4 4M6 10H4v10h16V10h-2" />
        </svg>
        <span aria-live="polite">{status === "copied" ? t("copied") : (label ?? t("share"))}</span>
      </button>
      {status === "manual" && (
        <label className="mt-2 block text-xs text-zinc-300">{t("manual")}
          <input readOnly value={url} autoFocus onFocus={(e) => e.currentTarget.select()}
            className="mt-1 block w-full rounded-lg border border-white/20 bg-zinc-900 px-3 py-2 text-sm" />
        </label>
      )}
    </div>
  );
}

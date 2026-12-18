"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useHydrated } from "@/components/useHydrated";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { getFavoritesSnapshot, getServerFavoritesSnapshot, subscribeFavorites, toggleFavorite } from "@/lib/favorites";
import { galleryFavoriteInput, liveFavoriteInput } from "@/lib/gallery-favorites";

export default function SaveGalleryWallpaper({ id, media = "image", compactLabel }: { id: string; media?: "image" | "video"; compactLabel?: string }) {
  const t = useTranslations("savedWallpapers");
  const favorites = useSyncExternalStore(subscribeFavorites,getFavoritesSnapshot,getServerFavoritesSnapshot);
  const ready = useHydrated();
  const [notice,setNotice] = useState<"added"|"removed"|"limit-reached"|"unavailable"|null>(null);
  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(null), 3000);
    return () => window.clearTimeout(timeout);
  }, [notice]);
  const input = media === "video" ? liveFavoriteInput(id) : galleryFavoriteInput(id);
  if (!input) return null;
  const saved = favorites.some(item => item.key === input.key);
  const action = saved ? t("remove") : t("save");
  const compact = !!compactLabel;
  if (compact && !ready) return null;
  const warning = notice === "limit-reached" || notice === "unavailable";
  const relevant = warning || (saved ? notice === "added" : notice === "removed");
  return <div className={compact ? "absolute right-2 top-2 flex max-w-[80%] flex-col items-end gap-1" : "space-y-1"}>
    <button type="button" disabled={!ready} aria-pressed={saved} onClick={() => setNotice(toggleFavorite(input))}
      aria-label={compact ? action + " · " + compactLabel : undefined} title={compact ? action : undefined}
      className={compact
        ? "inline-flex size-11 items-center justify-center rounded-full border border-white/15 bg-black/45 text-white backdrop-blur-sm hover:bg-black/75 focus-visible:outline-violet-300 aria-pressed:bg-violet-600"
        : "inline-flex min-h-10 items-center gap-2 rounded-full border border-white/20 px-4 text-sm text-zinc-200 hover:border-violet-300 focus-visible:outline-2 focus-visible:outline-violet-300"}>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.6" className={compact ? "size-5" : "size-4"}><path d="M6 4h12v17l-6-4-6 4z"/></svg>
      {!compact && action}
    </button>
    {notice && relevant && <p role="status" className={compact ? (warning ? "rounded-lg bg-black/90 px-3 py-2 text-xs text-white" : "sr-only") : "text-xs text-zinc-300"}>{t(notice === "limit-reached" ? "limit" : notice)}</p>}
    {!compact && saved && <Link href="/my-creations#saved-wallpapers" prefetch={false} className="block text-xs text-violet-300 hover:underline">{t("view")}</Link>}
  </div>;
}

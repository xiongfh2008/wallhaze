"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { getFavoritesSnapshot, getServerFavoritesSnapshot, subscribeFavorites, toggleFavorite } from "@/lib/favorites";
import { galleryFavoriteInput, liveFavoriteInput } from "@/lib/gallery-favorites";

export default function SaveGalleryWallpaper({ id, media = "image" }: { id: string; media?: "image" | "video" }) {
  const t = useTranslations("savedWallpapers");
  const favorites = useSyncExternalStore(subscribeFavorites,getFavoritesSnapshot,getServerFavoritesSnapshot);
  const [ready,setReady] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser hydration readiness
    setReady(true);
  }, []);
  const [notice,setNotice] = useState<"added"|"removed"|"limit-reached"|"unavailable"|null>(null);
  const input = media === "video" ? liveFavoriteInput(id) : galleryFavoriteInput(id);
  if (!input) return null;
  const saved = favorites.some(item => item.key === input.key);
  return <div className="space-y-1">
    <button type="button" disabled={!ready} aria-pressed={saved} onClick={() => setNotice(toggleFavorite(input))}
      className="inline-flex min-h-10 items-center gap-2 rounded-full border border-white/20 px-4 text-sm text-zinc-200 hover:border-violet-300 focus-visible:outline-2 focus-visible:outline-violet-300">
      <svg aria-hidden="true" viewBox="0 0 24 24" fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.6" className="size-4"><path d="M6 4h12v17l-6-4-6 4z"/></svg>
      {saved ? t("remove") : t("save")}
    </button>
    {notice && <p role="status" className="text-xs text-zinc-300">{t(notice === "limit-reached" ? "limit" : notice)}</p>}
    {saved && <Link href="/my-creations#saved-wallpapers" prefetch={false} className="block text-xs text-violet-300 hover:underline">{t("view")}</Link>}
  </div>;
}

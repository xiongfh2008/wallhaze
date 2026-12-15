"use client";

import { useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { getFavoritesSnapshot,getServerFavoritesSnapshot,subscribeFavorites,removeFavorite } from "@/lib/favorites";
import { savedGalleryWallpaper, savedLiveWallpaper } from "@/lib/gallery-favorites";
import WallpaperImage from "@/components/WallpaperImage";

export default function SavedGalleryWallpapers() {
  const t = useTranslations("savedWallpapers");
  const titles = useTranslations("galleryWallpapers");
  const live = useTranslations("liveGallery");
  const favorites = useSyncExternalStore(subscribeFavorites,getFavoritesSnapshot,getServerFavoritesSnapshot);
  const [failed,setFailed] = useState(false);
  const entries = favorites.filter(item => item.source === "gallery" || item.source === "live-gallery");
  return <section id="saved-wallpapers" className="my-10 scroll-mt-24" aria-labelledby="saved-wallpapers-heading">
    <h2 id="saved-wallpapers-heading" className="text-xl font-semibold">{t("title")}</h2>
    <p className="mt-2 text-sm text-zinc-400">{t("local")}</p>
    {failed && <p role="status" className="mt-2 text-sm text-amber-300">{t("unavailable")}</p>}
    {!entries.length ? <p className="mt-4 text-sm text-zinc-300">{t("empty")} <Link href="/wallpapers" className="text-violet-300 underline">{t("browse")}</Link> · <Link href="/live-wallpapers" className="text-violet-300 underline">{live("title")}</Link></p> :
      <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{entries.map(entry => {
        const work = entry.source === "gallery" ? savedGalleryWallpaper(entry.sourceId) : null;
        const video = entry.source === "live-gallery" ? savedLiveWallpaper(entry.sourceId) : null;
        const href = work ? "/wallpapers/"+work.id : video ? "/live-wallpapers/"+video.id : null;
        const title = work ? (titles.has(work.id+".title") ? titles(work.id+".title") : work.title) : video ? live(video.id) : t("withdrawn");
        return <li key={entry.id} className="overflow-hidden rounded-xl border border-white/10 bg-white/[.02]">
          {work?.image && <Link href={"/wallpapers/"+work.id} prefetch={false} className="block aspect-video overflow-hidden">
            <WallpaperImage src={work.image} alt={title} gradient={work.gradient} className="h-full w-full object-contain" />
          </Link>}
          {video && href && <Link href={href} prefetch={false} className="relative block aspect-video overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element -- audited current poster */}
            <img src={video.poster} alt={title} width={video.width} height={video.height} loading="lazy" className="h-full w-full object-contain" />
            <span className="absolute bottom-2 right-2 rounded bg-black/70 px-2 py-1 text-xs text-white">MP4 · {video.durationSeconds}s</span>
          </Link>}
          <div className="space-y-2 p-3">
            {href ? <Link href={href} prefetch={false} className="block text-sm hover:underline">{title}</Link> : <p className="text-sm text-zinc-400">{title}</p>}
            <button type="button" onClick={() => setFailed(!removeFavorite(entry.id))} className="min-h-9 text-xs text-violet-300 underline-offset-4 hover:underline">{t("remove")}</button>
          </div>
        </li>;
      })}</ul>}
  </section>;
}

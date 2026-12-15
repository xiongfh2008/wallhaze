"use client";

import { useState, useSyncExternalStore } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { savedGalleryWallpaper, savedLiveWallpaper } from "@/lib/gallery-favorites";
import {
  clearDownloads, deleteDownload, downloadSnapshot, downloadWallpaper,
  DOWNLOAD_LIMIT, serverDownloads, subscribeDownloads, type Attempt,
} from "@/lib/wallpaper-downloads";

const action = "min-h-10 rounded-full px-3 text-sm text-zinc-300 hover:bg-white/10 disabled:opacity-50";

export default function DownloadHistory() {
  const t = useTranslations("downloads");
  const saved = useTranslations("savedWallpapers");
  const titles = useTranslations("galleryWallpapers");
  const live = useTranslations("liveGallery");
  const locale = useLocale();
  const rows = useSyncExternalStore(subscribeDownloads, downloadSnapshot, serverDownloads);
  const [busy, setBusy] = useState<Attempt | null>(null);
  const [error, setError] = useState(false);
  const [notice, setNotice] = useState("");
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" });

  async function retry(row: Attempt) {
    if (busy) return;
    setBusy(row);
    setError(false);
    setNotice(t("busy"));
    try {
      const result = await downloadWallpaper(row.kind, row.id, "downloads");
      setNotice(t(result === "downloaded" ? "started" : result));
    } finally { setBusy(null); }
  }

  function remove(row?: Attempt) {
    if (busy || (!row && !window.confirm(t("confirm")))) return;
    setNotice("");
    setError(!(row ? deleteDownload(row) : clearDownloads()));
  }

  return (
    <section id="downloads" className="my-10 scroll-mt-24" aria-labelledby="downloads-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="downloads-title" className="text-xl font-semibold">{t("title")}</h2>
        {rows?.length !== 0 && (
          <button type="button" className={action} disabled={!!busy} onClick={() => remove()}>{t("clear")}</button>
        )}
      </div>
      <p className="mt-2 text-sm text-zinc-400">{t("hint", { count: DOWNLOAD_LIMIT })}</p>
      <div role="status" className="mt-2 text-sm text-violet-200">
        {notice} {(error || !rows) && saved("unavailable")}
      </div>
      {rows?.length === 0 && <p className="mt-3 text-sm text-zinc-300">{t("empty")}</p>}
      {!!rows?.length && (
        <ul className="mt-4 max-h-[30rem] divide-y divide-white/10 overflow-y-auto rounded-2xl border border-white/10 bg-white/[.02]">
          {rows.map((row) => {
            const still = row.kind === "image" ? savedGalleryWallpaper(row.id) : null;
            const movie = row.kind === "video" ? savedLiveWallpaper(row.id) : null;
            const link = still ? "/wallpapers/" + still.id : movie ? "/live-wallpapers/" + movie.id : null;
            const title = still ? (titles.has(still.id + ".title") ? titles(still.id + ".title") : still.title)
              : movie ? live(movie.id) : saved("withdrawn");
            const date = new Date(row.at);
            return (
              <li key={[row.kind, row.id, row.at].join(".")} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-[1_1_16rem]">
                  {link ? <Link href={link} prefetch={false} className="font-medium hover:underline">{title}</Link> : title}
                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-zinc-400">
                    <span>{t(row.kind)}</span>
                    <time dateTime={date.toISOString()}>{dates.format(date)}</time>
                    <span className={row.status === "failed" ? "text-amber-300" : "text-zinc-300"}>{t(row.status)}</span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  {link && <button type="button" disabled={!!busy} onClick={() => retry(row)}
                    className={action + " border border-violet-400/30 bg-violet-400/10"}>
                    {busy === row ? t("busy") : t("again")}
                  </button>}
                  <button type="button" className={action} disabled={!!busy} onClick={() => remove(row)}
                    aria-label={t("remove") + " · " + title}>{t("remove")}</button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { publicLiveWallpapers } from "@/lib/public-live-wallpapers";
import type { DeviceCategory } from "@/lib/media";
import LiveDownloadLink from "@/components/LiveDownloadLink";
import LiveVideoPlayer from "@/components/studio/LiveVideoPlayer";

// Share the free gallery's rights checks, player, localized titles and downloads.
// Browsing the static library should never initiate six background MP4 transfers.
const catalog = publicLiveWallpapers();

export default function LiveDemoGallery({ deviceFilter, onShowAll }: {
  deviceFilter: "all" | DeviceCategory;
  onShowAll: () => void;
}) {
  const t = useTranslations("liveGallery");
  const gallery = useTranslations("gallery");
  const devices = useTranslations("devices");
  const demos = deviceFilter === "all" ? catalog : catalog.filter(demo => demo.devices.includes(deviceFilter));
  if (!catalog.length) return null;
  return (
    <section aria-labelledby="live-demo-heading" className="mb-12">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-2xl">
          <h2 id="live-demo-heading" className="text-2xl font-semibold tracking-tight md:text-3xl">
            {t("title")}
          </h2>
          {demos.length > 0 && <p className="mt-2 text-sm leading-relaxed text-zinc-400">{t("summary")}</p>}
        </div>
        {demos.length > 0 && <Link href="/live-wallpapers" prefetch={false} className="text-sm font-medium text-violet-300 hover:underline">
          {t("browseAll", { count: catalog.length })} →
        </Link>}
      </div>
      {deviceFilter !== "all" && !demos.length ? (
        <div className="rounded-2xl border border-white/10 bg-white/[.03] p-5">
          <p role="status" className="text-sm text-zinc-200">{gallery("noLiveDevice", { device: devices(deviceFilter) })}</p>
          <button type="button" onClick={onShowAll} className="mt-3 min-h-11 rounded-xl bg-violet-600 px-4 text-sm font-medium text-white">
            {catalog.every(item => item.width > item.height)
              ? gallery("viewLandscape", { count: catalog.length })
              : t("browseAll", { count: catalog.length })}
          </button>
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {demos.map(demo => (
            <li key={demo.id} className="min-w-0 overflow-hidden rounded-2xl border border-white/10 bg-black/30">
              <div style={{ aspectRatio: demo.width + "/" + demo.height }}>
                <LiveVideoPlayer src={demo.video} poster={demo.poster} durationSeconds={demo.durationSeconds}
                  label={t(demo.id)} publicGallery={{ id: demo.id, surface: "gallery" }} />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 p-3">
                <Link href={`/live-wallpapers/${demo.id}`} prefetch={false}
                  className="inline-flex min-h-11 flex-col justify-center hover:text-violet-200 focus-visible:outline-violet-300">
                  <span className="font-semibold">{t(demo.id)} ↗</span>
                  <span className="text-xs tabular-nums text-zinc-400">{demo.width} × {demo.height} · MP4</span>
                </Link>
                <LiveDownloadLink id={demo.id} video={demo.video} surface="gallery" />
              </div>
            </li>
          ))}
        </ul>
      )}
      <Link href="/studio?media=video" prefetch={false} className="mt-4 inline-flex min-h-11 items-center text-sm text-violet-300 hover:underline">
        {t("create")} →
      </Link>
    </section>
  );
}

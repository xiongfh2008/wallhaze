"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { galleryParams, PAGE_SIZE, readGalleryView, withGalleryQuery, type GalleryView } from "@/lib/gallery-view";
import { QueryObserver, replaceQuery, usePageQuery } from "@/components/usePageQuery";
import { rememberGalleryCard, useGalleryPosition } from "./GalleryReturn";
import SharePage from "@/components/SharePage";
import { useTranslations } from "next-intl";
import WallpaperBrowser from "@/components/WallpaperBrowser";
import LiveDemoGallery from "@/components/gallery/LiveDemoGallery";
import {
  DEVICE_ORDER,
  type DeviceCategory,
} from "@/lib/media";
import { detectDeviceProfile, readScreenInfo } from "@/lib/studio/device";

export default function GalleryExperience({ url }: { url: string }) {
  const t = useTranslations("gallery");
  const share = useTranslations("sharing");
  const tDevices = useTranslations("devices");
  const search = usePageQuery();
  const view = useMemo(() => readGalleryView(search ?? ""), [search]);
  const { mode, device: deviceFilter } = view;
  useGalleryPosition(search);
  function change(patch: Partial<GalleryView>) {
    const next = { ...view, visibleCount: PAGE_SIZE, ...patch };
    replaceQuery(galleryParams(next, window.location.search));
  }
  const [preferredDevice, setPreferredDevice] = useState<DeviceCategory | null>(null);

  useEffect(() => {
    const info = readScreenInfo();
    const profile = info ? detectDeviceProfile(info) : null;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser facts after hydration
    setPreferredDevice(profile?.device ?? null);
  }, []);

  const shareUrl = withGalleryQuery(url, view);
  const showLive = mode === "all" || mode === "live";
  const showStatic = mode === "all" || mode === "static";

  return (
    <div data-gallery onClickCapture={rememberGalleryCard}>
      <Suspense fallback={null}><QueryObserver /></Suspense>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-black/25 p-2 sm:p-3">
        <div
          role="group"
          aria-label={t("mediaTabsAria")}
          className="inline-flex max-w-full flex-wrap items-center gap-1"
        >
          {(["all", "static", "live"] as const).map((id) => {
            const active = mode === id;
            const label =
              id === "all"
                ? t("allMedia")
                : id === "static"
                  ? t("staticTab")
                  : t("liveTab");
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => change({ mode: id })}
                className={`min-h-10 rounded-xl px-2.5 py-1.5 text-xs sm:px-3.5 sm:text-sm font-medium outline-none transition focus-visible:ring-2 focus-visible:ring-violet-400/70 ${
                  active
                    ? "bg-gradient-to-r from-violet-600/80 to-fuchsia-600/70 text-white shadow-lg shadow-violet-950/30"
                    : "text-zinc-400 hover:bg-white/5 hover:text-zinc-200"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 md:justify-end">
          <span className="hidden sm:inline text-[11px] font-medium uppercase tracking-wide text-zinc-500">
            {t("deviceFilterLabel")}
          </span>
          <div
            role="group"
            aria-label={t("deviceFilterAria")}
            className="flex flex-wrap gap-1"
          >
            <button
              type="button"
              aria-pressed={deviceFilter === "all"}
              onClick={() => change({ device: "all" })}
              className={`min-h-10 rounded-full border px-2 sm:px-3 py-1.5 text-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/60 ${
                deviceFilter === "all"
                  ? "border-violet-400/70 bg-violet-500/20 text-white"
                  : "border-white/10 bg-white/5 text-zinc-400 hover:border-white/25 hover:text-zinc-100"
              }`}
            >
              {t("allDevices")}
            </button>
            {DEVICE_ORDER.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={deviceFilter === id}
                onClick={() => change({ device: id })}
                className={`min-h-10 rounded-full border px-2 sm:px-3 py-1.5 text-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/60 ${
                  deviceFilter === id
                    ? "border-violet-400/70 bg-violet-500/20 text-white"
                    : "border-white/10 bg-white/5 text-zinc-400 hover:border-white/25 hover:text-zinc-100"
                }`}
              >
                {tDevices(id)}
              </button>
            ))}
          </div>
          {preferredDevice ? (
            <span className="hidden text-[11px] text-zinc-500 2xl:inline">
              {t("deviceAutoHint", { device: tDevices(preferredDevice) })}
            </span>
          ) : null}
        </div>
        <SharePage key={search} surface="gallery" title={t("title")}
          label={shareUrl !== url ? share("results") : undefined}
          url={shareUrl} />
      </div>
      <div hidden={!showStatic}>
        <WallpaperBrowser view={view} change={change} />
      </div>
      {showLive ? (
        <LiveDemoGallery deviceFilter={deviceFilter} onShowAll={() => change({ device: "all" })} />
      ) : null}
    </div>
  );
}

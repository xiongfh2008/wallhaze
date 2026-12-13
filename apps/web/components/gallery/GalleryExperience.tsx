"use client";

import { useSearchParams } from "next/navigation";
import { galleryFilters } from "@/lib/gallery-filters";
import { Suspense, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import WallpaperBrowser from "@/components/WallpaperBrowser";
import LiveDemoGallery from "@/components/gallery/LiveDemoGallery";
import {
  DEVICE_ORDER,
  type DeviceCategory,
} from "@/lib/media";
import { detectDeviceProfile, readScreenInfo } from "@/lib/studio/device";

type GalleryMode = "all" | "static" | "live";

/**
 * Gallery shell. Media type and device are one compact top toolbar shared by
 * the motion-demo section and the static grid — no duplicated device controls
 * inside each section. User-generated videos are never published here.
 */
function GalleryEntry({ onChange }: { onChange: (value: string) => void }) {
  const params = useSearchParams();
  const filters = new URLSearchParams();
  for (const name of ["device", "style", "q"]) {
    const value = params.get(name)?.slice(0, 80);
    if (value) filters.set(name, value);
  }
  const search = filters.toString();
  useEffect(() => onChange(search), [onChange, search]);
  return null;
}

// Only the URL reader needs a Suspense boundary. Keep the gallery in server HTML.
export default function GalleryExperience() {
  const [search, setSearch] = useState("");
  return (
    <>
      <Suspense fallback={null}>
        <GalleryEntry onChange={setSearch} />
      </Suspense>
      <GalleryContent key={search} initial={galleryFilters(new URLSearchParams(search))} />
    </>
  );
}

function GalleryContent({ initial }: { initial: ReturnType<typeof galleryFilters> }) {
  const t = useTranslations("gallery");
  const tDevices = useTranslations("devices");
  const [mode, setMode] = useState<GalleryMode>(initial.style || initial.query ? "static" : "all");
  const [deviceFilter, setDeviceFilter] = useState<"all" | DeviceCategory>(initial.device);
  const [preferredDevice, setPreferredDevice] = useState<DeviceCategory | null>(null);

  useEffect(() => {
    const info = readScreenInfo();
    const profile = info ? detectDeviceProfile(info) : null;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser facts after hydration
    setPreferredDevice(profile?.device ?? null);
  }, []);

  const showLive = mode === "all" || mode === "live";
  const showStatic = mode === "all" || mode === "static";

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/25 p-3">
        <div
          role="group"
          aria-label={t("mediaTabsAria")}
          className="inline-flex max-w-full flex-nowrap items-center gap-1"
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
                onClick={() => setMode(id)}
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
          <span className="text-[11px] font-medium uppercase tracking-wide text-zinc-500">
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
              onClick={() => setDeviceFilter("all")}
              className={`min-h-9 rounded-full border px-3 py-1.5 text-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/60 ${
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
                onClick={() => setDeviceFilter(id)}
                className={`min-h-9 rounded-full border px-3 py-1.5 text-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/60 ${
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
            <span className="hidden text-[11px] text-zinc-500 xl:inline">
              {t("deviceAutoHint", { device: tDevices(preferredDevice) })}
            </span>
          ) : null}
        </div>
      </div>

      <div hidden={!showStatic}>
        <WallpaperBrowser
          deviceFilter={deviceFilter}
          initialStyle={initial.style}
          initialQuery={initial.query}
          onDeviceReset={() => setDeviceFilter("all")}
        />
      </div>
      {showLive ? (
        <LiveDemoGallery key={deviceFilter} deviceFilter={deviceFilter} />
      ) : null}
    </div>
  );
}

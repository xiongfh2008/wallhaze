"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { DEVICE_ORDER, type DeviceCategory } from "@/lib/media";
import { WALLPAPER_PRESETS, resizerHref } from "@/lib/wallpaper-presets";

export default function WallpaperSizeLinks({ artwork, initialDevice }: { artwork: string; initialDevice: DeviceCategory }) {
  const t = useTranslations("wallpaperTools");
  const d = useTranslations("devices");
  const [device, setDevice] = useState<DeviceCategory>(initialDevice);
  return <section className="space-y-3">
    <h2 className="text-sm font-medium text-zinc-200">{t("deviceSizeTitle")}</h2>
    <div className="flex flex-wrap gap-2">
      {DEVICE_ORDER.map(id => <button key={id} type="button" aria-pressed={id === device} onClick={() => setDevice(id)}
        className="min-h-10 rounded-full border border-white/15 px-3 py-2 text-xs aria-pressed:bg-violet-500/30">{d(id)}</button>)}
    </div>
    <div className="flex flex-wrap gap-2">
      {WALLPAPER_PRESETS.filter(p => p.device === device).map(p =>
        <Link key={`${p.width}x${p.height}`} href={resizerHref(p, artwork)} prefetch={false}
          className="rounded-full border border-white/15 px-3 py-2 text-xs text-violet-200 hover:bg-white/10">{p.width} × {p.height}</Link>)}
      <Link href={`/wallpaper-resizer?art=${encodeURIComponent(artwork)}`} prefetch={false}
        className="rounded-full border border-white/15 px-3 py-2 text-xs text-violet-200 hover:bg-white/10">{t("customSize")}</Link>
    </div>
    <p className="text-xs text-zinc-400">{t("sizeGuide")}</p>
  </section>;
}

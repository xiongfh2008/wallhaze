"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { estimatedScreenSize, resizerHref } from "@/lib/wallpaper-presets";
import { validOutput, type Size } from "@/lib/wallpaper-crop";

export default function WallpaperScreenEstimate() {
  const t = useTranslations("wallpaperTools");
  const [size, setSize] = useState<Size | null>(null);
  const [checked, setChecked] = useState(false);
  return <div className="my-6 rounded-2xl border border-white/10 p-5">
    <p className="text-sm text-zinc-300">{t("estimateNote")}</p>
    <button type="button" className="mt-3 rounded-full bg-violet-600 px-4 py-2 font-medium text-white"
      onClick={() => { setSize(estimatedScreenSize(window.screen.width, window.screen.height, window.devicePixelRatio)); setChecked(true); }}>
      {t("estimate")}
    </button>
    {checked && <div className="mt-3 text-sm" role="status">
      {size ? <><strong className="tabular-nums">{size.width} × {size.height} px</strong>
        {validOutput(size) && <Link className="ml-3 text-violet-300 underline" href={resizerHref(size)}>{t("resize")}</Link>}</> : t("error")}
    </div>}
  </div>;
}

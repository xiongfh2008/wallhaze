"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { WALLPAPER_PRESETS, gradientEndpoints, isHexColor, GRADIENT_PALETTES, SOLID_PALETTE } from "@/lib/wallpaper-presets";
import { MAX_EDGE, validOutput } from "@/lib/wallpaper-crop";
import { timestampedBaseName } from "@/lib/download";
import { trackGalleryEvent } from "@/lib/gallery-events";

const input = "mt-1 block w-full rounded-xl border border-white/15 bg-black/30 p-2 text-white";
export default function ColorWallpaperGenerator({ mode }: { mode: "gradient" | "solid" }) {
  const t = useTranslations("wallpaperTools");
  const [first, setFirst] = useState("#242143");
  const [second, setSecond] = useState("#bfa2e8");
  const [angle, setAngle] = useState(135);
  const [w, setW] = useState("1080");
  const [h, setH] = useState("1920");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<"started" | "exportError" | null>(null);
  const width = Number(w), height = Number(h);
  const valid = validOutput({ width, height }) && isHexColor(first) && isHexColor(second);
  const safeFirst = isHexColor(first) ? first : "#242143";
  const safeSecond = isHexColor(second) ? second : "#bfa2e8";
  const background = mode === "gradient" ? `linear-gradient(${angle}deg, ${safeFirst}, ${safeSecond})` : safeFirst;
  async function save() {
    if (!valid || busy) return;
    setBusy(true); setStatus(null);
    const canvas = document.createElement("canvas");
    try {
      canvas.width = width; canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable");
      if (mode === "gradient") {
        const { x0, y0, x1, y1 } = gradientEndpoints(width, height, angle);
        const fill = ctx.createLinearGradient(x0, y0, x1, y1);
        fill.addColorStop(0, first); fill.addColorStop(1, second);
        ctx.fillStyle = fill;
      } else ctx.fillStyle = first;
      ctx.fillRect(0, 0, width, height);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("PNG unavailable");
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = timestampedBaseName(`wallhaze-${mode}-${width}x${height}`) + ".png";
      document.body.append(link);
      try { link.click(); } finally { link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1500); }
      setStatus("started");
      trackGalleryEvent("color_export", { surface: "tools" });
    } catch { setStatus("exportError"); } finally { canvas.width = canvas.height = 0; setBusy(false); }
  }
  return <div className="grid gap-6 rounded-3xl border border-white/10 bg-zinc-950 p-5 md:grid-cols-2" data-clarity-mask="true"
    onChange={() => setStatus(null)}>
    <div className="flex min-h-64 items-center justify-center rounded-2xl bg-white/5 p-4">
      <div role="img" aria-label={t("preview")} className="rounded-lg shadow-xl ring-1 ring-white/20"
        style={{ background, aspectRatio: valid ? `${width}/${height}` : "9/16", width: valid ? `min(100%, ${45 * width / height}svh)` : "10rem" }} />
    </div>
    <div className="min-w-0 space-y-4">
      <fieldset>
        <legend className="mb-2 text-sm font-medium">{t("palettes")}</legend>
        <div className="flex flex-wrap gap-2">
          {mode === "gradient" ? GRADIENT_PALETTES.map(p => <button type="button" key={p.id}
            aria-pressed={p.first.toLowerCase() === first.toLowerCase() && p.second.toLowerCase() === second.toLowerCase() && angle === p.angle}
            onClick={() => {setFirst(p.first); setSecond(p.second); setAngle(p.angle); setStatus(null);}}
            className="rounded-xl border border-white/15 p-2 text-xs aria-pressed:border-violet-300">
            <span aria-hidden="true" className="mb-1 block h-8 w-16 rounded" style={{background: `linear-gradient(${p.angle}deg, ${p.first}, ${p.second})`}} />
            {t(p.id)}
          </button>) : SOLID_PALETTE.map(c => <button type="button" key={c} aria-label={c} title={c}
            aria-pressed={c.toLowerCase() === first.toLowerCase()} onClick={() => {setFirst(c); setStatus(null);}}
            className="h-11 w-11 rounded-lg border border-white/25 aria-pressed:ring-2 aria-pressed:ring-violet-400 aria-pressed:ring-offset-2 aria-pressed:ring-offset-zinc-950" style={{background:c}} />)}
        </div>
      </fieldset>
      <div className="grid grid-cols-2 gap-3">
        <div className="min-w-0"><label className="text-sm">{t("firstColor")}<input className="mt-2 h-12 w-full rounded" type="color" value={safeFirst} onChange={e => setFirst(e.target.value)} /></label>
          <label className="text-xs text-zinc-300">HEX<input className={input} type="text" spellCheck={false} maxLength={7} value={first} aria-invalid={!isHexColor(first)} onChange={e => setFirst(e.target.value)} /></label>
        </div>
        {mode === "gradient" && <div className="min-w-0"><label className="text-sm">{t("secondColor")}<input className="mt-2 h-12 w-full rounded" type="color" value={safeSecond} onChange={e => setSecond(e.target.value)} /></label>
          <label className="text-xs text-zinc-300">HEX<input className={input} type="text" spellCheck={false} maxLength={7} value={second} aria-invalid={!isHexColor(second)} onChange={e => setSecond(e.target.value)} /></label>
        </div>}
      </div>
      {(!isHexColor(first) || !isHexColor(second)) && <p role="alert" className="text-sm text-amber-200">{t("hexError")}</p>}
      {mode === "gradient" && <label className="block text-sm">{t("angle")} · {angle}°<input className="block w-full accent-violet-400" type="range" min="0" max="360" value={angle} onChange={e => setAngle(Number(e.target.value))} /></label>}
      <div className="flex flex-wrap gap-2">
        {WALLPAPER_PRESETS.map(p => <button type="button" key={`${p.width}x${p.height}`} aria-pressed={p.width === width && p.height === height}
          onClick={() => {setW(String(p.width)); setH(String(p.height)); setStatus(null);}}
          className="rounded-full border border-white/15 px-3 py-2 text-xs aria-pressed:bg-violet-500/30">{p.width} × {p.height}</button>)}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label>{t("width")} (px)<input className={input} type="number" min="64" max={MAX_EDGE} step="1" value={w} onChange={e => setW(e.target.value)} /></label>
        <label>{t("height")} (px)<input className={input} type="number" min="64" max={MAX_EDGE} step="1" value={h} onChange={e => setH(e.target.value)} /></label>
      </div>
      {!validOutput({ width, height }) && <p role="alert" className="text-sm text-amber-200">{t("limits")}</p>}
      <button type="button" disabled={!valid || busy} onClick={() => void save()}
        className="w-full rounded-full bg-violet-600 px-4 py-3 font-semibold text-white disabled:opacity-50">{busy ? t("loading") : t("download")}</button>
      <p role="status" className="text-sm text-zinc-300">{status ? t(status) : ""}</p>
    </div>
  </div>;
}

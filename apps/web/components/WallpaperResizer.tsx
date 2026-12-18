"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { sourceRect, validOutput, MAX_EDGE, MAX_PIXELS } from "@/lib/wallpaper-crop";
import { trackGalleryEvent } from "@/lib/gallery-events";
import { WALLPAPER_PRESETS, readCropSettings, cropQuery } from "@/lib/wallpaper-presets";
import SharePage from "@/components/SharePage";
import { replaceQuery } from "@/components/usePageQuery";
import { timestampedBaseName } from "@/lib/download";

type Source = { id: string; src: string };
type Bitmap = { image: HTMLImageElement; width: number; height: number; art?: string };
const presets = WALLPAPER_PRESETS;
const pill = "rounded-full border border-white/15 px-3 py-2 text-xs text-zinc-200 hover:bg-white/10 aria-pressed:border-violet-400 aria-pressed:bg-violet-400/15 aria-pressed:text-violet-100";
const input = "mt-1 w-full rounded-xl border border-white/15 bg-black/25 px-3 py-2.5 text-base tabular-nums text-white focus:border-violet-300";

function draw(canvas: HTMLCanvasElement, image: HTMLImageElement, crop: ReturnType<typeof sourceRect>) {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = "#101018";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, crop.x, crop.y, crop.width, crop.height, 0, 0, canvas.width, canvas.height);
}

export default function WallpaperResizer({ sources, baseUrl }: { sources: Source[]; baseUrl: string }) {
  const share = useTranslations("sharing");
  const publicQuery = useRef<string | null>(null);
  const t = useTranslations("resizer");
  const [bitmap, setBitmap] = useState<Bitmap | null>(null);
  const [local, setLocal] = useState<File | null>(null);
  const [error, setError] = useState<"invalidFile" | "error" | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [size, setSize] = useState(["", ""]);
  const [clock, setClock] = useState(true);
  const [x, setX] = useState(50);
  const [y, setY] = useState(50);
  const [zoom, setZoom] = useState(100);
  const [exported, setExported] = useState(false);
  const preview = useRef<HTMLCanvasElement>(null);
  const width = Number(size[0]), height = Number(size[1]);
  const valid = validOutput({ width, height });
  const crop = bitmap && valid ? sourceRect(bitmap, { width, height }, x, y, zoom / 100) : null;
  const ready = !!bitmap && !!crop && !loading && !busy && error !== "invalidFile";

  const settings = cropQuery(local ? undefined : bitmap?.art, { width, height, x, y, zoom, clock });

  useEffect(() => {
    if (local) {
      replaceQuery(new URLSearchParams());
      return;
    }
    if (!settings || loading) return;
    publicQuery.current = settings;
    const timer = window.setTimeout(() => replaceQuery(new URLSearchParams(settings)), 180);
    return () => window.clearTimeout(timer);
  }, [local, settings, loading]);

  function resetPosition() {
    setX(50);
    setY(50);
    setZoom(100);
  }

  useEffect(() => {
    // Only a registry ID can select a source. Never fetch a URL from the query.
    const params = new URLSearchParams(publicQuery.current ?? window.location.search);
    const id = params.get("art") ?? "b2-magic-forest-well";
    const source = sources.find((item) => item.id === id) ?? sources[0];
    const image = new Image();
    const objectUrl = local ? URL.createObjectURL(local) : null;
    let active = true;
    const release = () => { if (objectUrl) URL.revokeObjectURL(objectUrl); };
    const fail = () => {
      release();
      if (active) {
        setBitmap(null);
        setError("invalidFile");
        setLoading(false);
      }
    };
    image.onerror = fail;
    image.onload = () => {
      if (!active) return;
      const w = image.naturalWidth, h = image.naturalHeight;
      if (!w || !h || w * h > 40_000_000) return fail();
      release();
      const scale = Math.min(1, MAX_EDGE / Math.max(w, h), Math.sqrt(MAX_PIXELS / (w * h)));
      setBitmap({ image, width: w, height: h, art: local ? undefined : source.id });
      const target = !local && source.id === id ? readCropSettings(params) : null;
      setSize(target ? [String(target.width), String(target.height)] : [String(Math.floor(w * scale)), String(Math.floor(h * scale))]);
      setX(target?.x ?? 50);
      setY(target?.y ?? 50);
      setZoom(target?.zoom ?? 100);
      setClock(target?.clock ?? (h > w));
      setLoading(false);
      setError(null);
    };
    if (objectUrl || source) image.src = objectUrl ?? source.src;
    else queueMicrotask(fail);
    return () => {
      active = false;
      image.onload = image.onerror = null;
      release();
    };
  }, [local, sources]);

  useEffect(() => {
    if (!bitmap || !preview.current || !validOutput({ width, height })) return;
    const canvas = preview.current;
    const scale = Math.min(1, 900 / Math.max(width, height));
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    draw(canvas, bitmap.image, sourceRect(bitmap, { width, height }, x, y, zoom / 100));
  }, [bitmap, width, height, x, y, zoom]);

  async function save() {
    if (!ready || !bitmap || !crop) return;
    setBusy(true);
    setError(null);
    setExported(false);
    const fields = { surface: "resizer", wallpaper_id: bitmap.art } as const;
    const canvas = document.createElement("canvas");
    try {
      canvas.width = width;
      canvas.height = height;
      draw(canvas, bitmap.image, crop);
      const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.95));
      if (!blob) throw new Error("Could not encode");
      const link = document.createElement("a");
      const url = URL.createObjectURL(blob);
      link.download = timestampedBaseName(`wallhaze-${width}x${height}`) + ".jpg";
      link.href = url;
      document.body.append(link);
      try {
        link.click();
      } finally {
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1500);
      }
      trackGalleryEvent("resize_export", fields);
      setExported(true);
    } catch {
      trackGalleryEvent("resize_failed", fields);
      setError("error");
    } finally {
      canvas.width = canvas.height = 0;
      setBusy(false);
    }
  }

  const portrait = height > width;
  const controls = [
    { label: "zoom", value: zoom, set: setZoom, min: 100, max: 300 },
    { label: "horizontal", value: x, set: setX, min: 0, max: 100, disabled: !crop || crop.width >= (bitmap?.width ?? 0) - 0.01 },
    { label: "vertical", value: y, set: setY, min: 0, max: 100, disabled: !crop || crop.height >= (bitmap?.height ?? 0) - 0.01 },
  ];
  return (
    <div className="grid gap-5 rounded-3xl border border-white/10 bg-zinc-950 p-3 md:grid-cols-[1.08fr_1fr] md:p-5" data-clarity-mask="true"
      onChange={() => setExported(false)}>
      <div className="relative flex min-h-[18rem] flex-col items-center justify-center gap-4 overflow-hidden rounded-2xl bg-gradient-to-br from-violet-500/15 via-zinc-900 to-teal-600/10 p-5">
        {bitmap && crop ? (
          <div className={`relative overflow-hidden bg-black shadow-2xl ring-1 ring-white/20 ${portrait ? "rounded-2xl" : "rounded-lg"}`}
            style={{ width: `min(100%, ${(width / height) * 52}svh)`, aspectRatio: `${width}/${height}`, containerType: "inline-size" }}>
            <canvas ref={preview} aria-label={t("preview")} className="absolute inset-0 h-full w-full" />
            {clock && portrait && (
              <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-[9%] text-center text-[21cqw] font-semibold leading-none tracking-tight text-white drop-shadow-lg">
                09:41
              </span>
            )}
          </div>
        ) : <div className="text-sm text-zinc-300">{loading ? t("loading") : t(error === "invalidFile" ? "invalidFile" : "limits")}</div>}
        {bitmap && <p className="text-center text-xs tabular-nums text-zinc-300">
          {t("original")} · {bitmap.width} × {bitmap.height}
          {bitmap.art && <Link className="ml-2 text-violet-300 hover:underline" href={`/wallpapers/${bitmap.art}`}> {t("view")} →</Link>}
        </p>}
      </div>
      <div className="min-w-0 space-y-5 px-2 py-3 md:px-4">
        <div>
          <label className="relative flex min-h-12 cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-dashed border-violet-300/50 bg-violet-500/10 px-3 text-sm text-violet-200 hover:bg-violet-400/20 focus-within:ring-2 focus-within:ring-violet-400">
            {t("choose")}
            <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (!file) return;
                if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)
                    || file.size > 20 * 1024 * 1024 || !file.size) {
                  setError("invalidFile");
                  return;
                }
                setError(null);
                setLoading(true);
                setLocal(file);
              }} />
          </label>
          <p className="mt-2 text-xs text-zinc-400">JPG · PNG · WebP　≤ 20 MB / 40 MP</p>
          {(local || error === "invalidFile") && <button type="button" className="mt-2 text-sm text-violet-300 hover:underline"
            onClick={() => {
              setError(null);
              setExported(false);
              if (local) { setLoading(true); setLocal(null); }
            }}>{t("restore")}</button>}
        </div>
        <div className="flex flex-wrap gap-2">
          {presets.map(({ width: w, height: h }) => <button type="button" key={`${w}x${h}`} className={pill} disabled={loading}
            aria-pressed={width === w && height === h}
            onClick={() => { setSize([String(w), String(h)]); setClock(h > w); setExported(false); }}>
            {w} × {h}
          </button>)}
        </div>
        <div className="grid grid-cols-2 gap-3">
          {["width", "height"].map((label, i) => (
            <label key={label} className="text-sm text-zinc-300">{t(label)} (px)
              <input type="number" disabled={loading} min="64" max={MAX_EDGE} step="1" inputMode="numeric" className={input}
                value={size[i]} onChange={(e) => setSize(size.map((v, j) => i === j ? e.target.value : v))} />
            </label>
          ))}
        </div>
        {!valid && !loading && bitmap && <p role="alert" className="text-xs text-amber-200">{t("limits")}</p>}
        <div className="space-y-2">
          {controls.map(({ label, value, set, min, max, disabled }) => (
            <label key={label} className={`grid grid-cols-[7rem_minmax(0,1fr)_3rem] items-center gap-2 text-sm ${disabled ? "text-zinc-500" : "text-zinc-200"}`}>
              {t(label)}
              <input type="range" value={value} min={min} max={max} disabled={loading || disabled} aria-label={t(label)}
                className="h-7 w-full accent-violet-400" onChange={(e) => set(Number(e.target.value))} />
              <span className="text-right text-xs tabular-nums">{value}%</span>
            </label>
          ))}
          <button type="button" disabled={loading} className="text-xs text-violet-300 hover:underline"
            onClick={() => { resetPosition(); setExported(false); }}>{t("reset")}</button>
        </div>
        {portrait && <label className="flex items-center gap-2 text-sm text-zinc-300">
          <input type="checkbox" disabled={loading} className="size-4 accent-violet-400" checked={clock} onChange={(e) => setClock(e.target.checked)} />
          {t("clock")}
        </label>}
        <div className="space-y-3">
          {crop?.enlarged && <p className="text-xs leading-5 text-amber-200">{t("upscale")}</p>}
          {error && <p role="alert" className="text-sm text-rose-200">{t(error)}</p>}
          <button disabled={!ready} type="button" onClick={save} className="min-h-12 w-full rounded-full bg-violet-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-violet-700 disabled:opacity-50">
            {busy ? t("loading") : t("save")}{valid && !busy && ` · ${width} × ${height}`}
          </button>
          {settings && ready && (
            <SharePage key={settings} surface="resizer" title={t("title")} label={share("settings")}
              url={baseUrl + "?" + settings} wallpaperId={bitmap?.art} />
          )}
          <p role="status" className="text-sm text-teal-200">{exported ? t("started") : ""}</p>
        </div>
      </div>
    </div>
  );
}

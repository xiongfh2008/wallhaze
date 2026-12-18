import { validOutput, type Size } from "@/lib/wallpaper-crop";
import type { DeviceCategory } from "@/lib/media";

export type WallpaperPreset = Size & { device: DeviceCategory };
// Common canvas sizes, not claims about specific device models.
export const WALLPAPER_PRESETS: readonly WallpaperPreset[] = [
  { device: "phone", width: 1080, height: 1920 },
  { device: "phone", width: 1170, height: 2532 },
  { device: "phone", width: 1440, height: 2560 },
  { device: "tablet", width: 1536, height: 2048 },
  { device: "tablet", width: 2048, height: 2732 },
  { device: "desktop", width: 1920, height: 1080 },
  { device: "desktop", width: 2560, height: 1440 },
  { device: "desktop", width: 3440, height: 1440 },
  { device: "desktop", width: 3840, height: 2160 },
];
export function resizeTarget(params: Pick<URLSearchParams, "get">): Size | null {
  const w = params.get("w"), h = params.get("h");
  if (!w || !h || !/^\d{2,4}$/.test(w) || !/^\d{2,4}$/.test(h)) return null;
  const size = { width: Number(w), height: Number(h) };
  return validOutput(size) ? size : null;
}
export function resizerHref(size: Size, artwork?: string) {
  const params = new URLSearchParams({ w: String(size.width), h: String(size.height) });
  if (artwork) params.set("art", artwork);
  return "/wallpaper-resizer?" + params.toString();
}
// A browser estimate only: system scaling, orientation and privacy settings affect it.
export function estimatedScreenSize(width: number, height: number, dpr: number): Size | null {
  if (![width, height, dpr].every(n => Number.isFinite(n) && n > 0)) return null;
  const result = { width: Math.round(width * dpr), height: Math.round(height * dpr) };
  return Number.isSafeInteger(result.width) && Number.isSafeInteger(result.height) ? result : null;
}

export function isHexColor(color: string) {
  return /^#[0-9a-f]{6}$/i.test(color);
}
// CSS gradient direction: 0deg up, 90deg right. Endpoints span the canvas.
export function gradientEndpoints(width: number, height: number, degrees: number) {
  const a = degrees * Math.PI / 180;
  const dx = Math.sin(a), dy = -Math.cos(a);
  const length = Math.abs(dx) * width + Math.abs(dy) * height;
  return { x0: width / 2 - dx * length / 2, y0: height / 2 - dy * length / 2,
    x1: width / 2 + dx * length / 2, y1: height / 2 + dy * length / 2 };
}

export const GRADIENT_PALETTES = [
  { id: "sunset", first: "#FF7A59", second: "#4B247A", angle: 155 },
  { id: "ocean", first: "#0B2447", second: "#38BDF8", angle: 135 },
  { id: "pastel", first: "#F7C8E0", second: "#C8D8FA", angle: 135 },
  { id: "forest", first: "#122F24", second: "#80B38D", angle: 45 },
  { id: "dark", first: "#000000", second: "#29223D", angle: 135 },
] as const;
export const SOLID_PALETTE = ["#000000", "#FFFFFF", "#181818", "#283A60", "#A989C5", "#E8BCCD", "#B8D5C1", "#E8D5A9"] as const;

type CropSettings = Size & { x: number; y: number; zoom: number; clock: boolean };

export function readCropSettings(params: URLSearchParams): CropSettings | null {
  const target = resizeTarget(params);
  if (!target) return null;
  function bounded(key: string, min: number, max: number, fallback: number) {
    const raw = params.get(key);
    const n = Number(raw);
    return raw && /^\d{1,3}$/.test(raw) && n >= min && n <= max ? n : fallback;
  }
  return {
    ...target,
    x: bounded("x", 0, 100, 50), y: bounded("y", 0, 100, 50),
    zoom: bounded("zoom", 100, 300, 100),
    clock: target.height > target.width && params.get("clock") !== "0",
  };
}

// art comes exclusively from the public registry. A local file has no id.
export function cropQuery(art: string | undefined, settings: CropSettings) {
  if (!art || !/^[a-z0-9-]+$/.test(art) || !validOutput(settings)) return "";
  const { width, height, x, y, zoom, clock } = settings;
  const params = new URLSearchParams({ art, w: String(width), h: String(height) });
  if (zoom !== 100) params.set("zoom", String(zoom));
  if (x !== 50) params.set("x", String(x));
  if (y !== 50) params.set("y", String(y));
  if (height > width && !clock) params.set("clock", "0");
  return params.toString();
}

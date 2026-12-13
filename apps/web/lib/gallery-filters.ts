import { isDeviceCategory } from "@/lib/media";
import { PUBLIC_WALLPAPERS } from "@/lib/wallpapers";

/** Accept only gallery filters. Never trust arbitrary style or device strings. */
export function galleryFilters(params: Pick<URLSearchParams, "get">) {
  const device = params.get("device");
  const style = params.get("style");
  return {
    device: isDeviceCategory(device) ? device : "all" as const,
    style: PUBLIC_WALLPAPERS.find((item) => item.styleId === style)?.styleId ?? null,
    query: (params.get("q") ?? "").trim().slice(0, 80),
  };
}

export function pixelQuery(value: string) {
  const match = /^(\d{2,5})\s*[x×]\s*(\d{2,5})(?:\s*px)?$/i.exec(value.trim());
  return match ? `${match[1]}x${match[2]}` : null;
}

import type { DeviceCategory } from "@/lib/media";

type GalleryEvent = "wallpaper_view" | "download_click" | "create_similar_click"
  | "create_style_click" | "generation_success" | "chatgpt_arrival";

interface GalleryFields {
  surface: "gallery" | "detail" | "studio" | "home" | "collection";
  device?: DeviceCategory;
  wallpaper_id?: string;
  landing_page?: string;
  media_type?: "image" | "video";
}

interface Analytics {
  gtag?: (command: "event", name: string, fields: object) => void;
  dataLayer?: object[];
  clarity?: (command: "event", name: string) => void;
}

export function fromChatGPT(search: string, referrer: string): boolean {
  if (new URLSearchParams(search).get("utm_source")?.toLowerCase() === "chatgpt.com") return true;
  try {
    const host = new URL(referrer).hostname;
    return host === "chatgpt.com" || host === "chat.openai.com";
  } catch {
    return false;
  }
}

/** Reuse configured analytics only. No scripts, storage, prompts, or raw referral URLs. */
export function trackGalleryEvent(event: GalleryEvent, fields: GalleryFields) {
  if (typeof window === "undefined") return;
  const analytics = window as Window & Analytics;
  try {
    const params = { ...fields, language: document.documentElement.lang };
    if (analytics.gtag) analytics.gtag("event", event, params);
    else analytics.dataLayer?.push({ event, ...params });
    analytics.clarity?.("event", event);
  } catch {
    // An unavailable analytics provider must never interrupt a download or a job.
  }
}

// One arrival per document, even in Strict Mode or after client navigation.
// The locale-aware router provides a pathname without query strings or hashes.
let arrivalChecked = false;
export function recordArrival(path: string) {
  if (typeof window === "undefined" || arrivalChecked) return;
  arrivalChecked = true;
  if (!fromChatGPT(window.location.search, document.referrer)) return;
  const surface = path === "/" ? "home"
    : path === "/wallpapers" ? "gallery"
    : path === "/studio" ? "studio"
    : /^\/wallpapers\/collections\/[a-z0-9-]+$/.test(path) ? "collection"
    : /^\/wallpapers\/[a-z0-9-]+$/.test(path) ? "detail"
    : null;
  if (surface) trackGalleryEvent("chatgpt_arrival", { surface, landing_page: path });
}

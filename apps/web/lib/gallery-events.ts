import type { DeviceCategory } from "@/lib/media";
import type { DownloadResult } from "@/lib/download";

export type GallerySurface = "gallery" | "detail" | "studio" | "home" | "collection" | "resizer" | "tools" | "auth" | "credits" | "downloads";
type GalleryEvent = "wallpaper_view" | "download_click" | "create_similar_click"
  | "create_style_click" | "generation_success" | "chatgpt_arrival" | "social_arrival"
  | "download_started" | "download_opened" | "download_failed" | "related_click"
  | "share_native" | "share_copy" | "resize_export" | "resize_failed"
  | "color_export" | "tool_studio_click" | "signup_success" | "checkout_started" | "checkout_sync_applied"
  | "live_detail_view" | "live_preview_play" | "live_download_click" | "live_create_click"
  | "topup_intent" | "studio_resume_click" | "generation_confirmed";

interface GalleryFields {
  surface: GallerySurface;
  device?: DeviceCategory;
  wallpaper_id?: string;
  landing_page?: string;
  media_type?: "image" | "video";
  after_download?: boolean;
}

interface Analytics {
  gtag?: (command: "event", name: string, fields: object) => void;
  dataLayer?: object[];
  clarity?: (command: "event" | "set", name: string, value?: string) => void;
}

function referralHost(referrer: string) {
  try {
    return new URL(referrer).hostname;
  } catch {
    return "";
  }
}

export function fromChatGPT(search: string, referrer: string): boolean {
  if (new URLSearchParams(search).get("utm_source")?.toLowerCase() === "chatgpt.com") return true;
  return ["chatgpt.com", "chat.openai.com"].includes(referralHost(referrer));
}

// Allowlist our two distribution channels. Don't forward arbitrary campaign
// text, identifiers, search terms, referral URLs or local file information.
export function socialSource(search: string, referrer: string) {
  const source = new URLSearchParams(search).get("utm_source")?.toLowerCase();
  if (source) return source === "pinterest" || source === "bluesky" ? source : null;
  const host = referralHost(referrer);
  if (host === "bsky.app") return "bluesky";
  if (["pinterest.com", "www.pinterest.com", "pin.it"].includes(host)) return "pinterest";
  return null;
}

// Cache only within this document, including subsequent client navigations.
// A child's wallpaper_view may fire before the Header's arrival effect.
let attribution: { source?: string; campaign?: string; campaign_content?: string } | undefined;
function entry() {
  if (!attribution) {
    const { search, pathname } = window.location;
    const source = socialSource(search, document.referrer);
    const params = new URLSearchParams(search);
    const campaign = params.get("utm_campaign");
    const art = pathname.match(/\/(?:wallpapers|live-wallpapers)\/([a-z0-9-]{1,80})\/?$/)?.[1];
    attribution = !source ? (fromChatGPT(search, document.referrer) ? { source: "chatgpt" } : {}) : {
      source,
      ...(campaign && /^(?:phone|desktop|tablet|live)_wallpapers_w[0-9]{2}$/.test(campaign) ? { campaign } : {}),
      ...(art && params.get("utm_content") === art ? { campaign_content: art } : {}),
    };
  }
  return attribution;
}

export function trackGalleryEvent(event: GalleryEvent, fields: GalleryFields) {
  if (typeof window === "undefined") return;
  const analytics = window as Window & Analytics;
  try {
    const params = { ...fields, ...entry(), language: document.documentElement.lang };
    if (analytics.gtag) analytics.gtag("event", event, params);
    else analytics.dataLayer?.push({ event, ...params });
  } catch {
    // An unavailable analytics provider must never interrupt the action.
  }
  try {
    const { source, campaign } = entry();
    if ((event === "social_arrival" || event === "chatgpt_arrival") && source) {
      analytics.clarity?.("set", "wallhaze_source", source);
      if (campaign) analytics.clarity?.("set", "wallhaze_campaign", campaign);
      if (fields.landing_page) analytics.clarity?.("set", "wallhaze_entry", fields.landing_page);
    }
    analytics.clarity?.("event", event);
  } catch {
    // Clarity may be blocked or unavailable.
  }
}

// A download attribute only reports handoff to the browser, never a saved file.
export function trackDownloadResult(outcome: DownloadResult, fields: GalleryFields) {
  trackGalleryEvent(outcome === "downloaded" ? "download_started"
    : outcome === "opened" ? "download_opened" : "download_failed", fields);
}

let arrivalChecked = false;
export function recordArrival(path: string) {
  if (typeof window === "undefined" || arrivalChecked) return;
  arrivalChecked = true;
  const surface = path === "/" ? "home"
    : ["/wallpapers", "/live-wallpapers"].includes(path) ? "gallery"
    : path === "/wallpaper-resizer" ? "resizer"
    : ["/wallpaper-tools", "/wallpaper-size", "/gradient-wallpaper-generator", "/solid-color-wallpaper-generator", "/wallpaper-guide", "/live-wallpaper-guide"].includes(path) ? "tools"
    : path === "/studio" ? "studio"
    : /^\/wallpapers\/collections\/[a-z0-9-]+$/.test(path) ? "collection"
    : /^\/(?:wallpapers|live-wallpapers)\/[a-z0-9-]+$/.test(path) ? "detail"
    : null;
  if (!surface) return;
  const landing = { surface, landing_page: path } as const;
  if (entry().source === "chatgpt") trackGalleryEvent("chatgpt_arrival", landing);
  else if (entry().source) trackGalleryEvent("social_arrival", landing);
}

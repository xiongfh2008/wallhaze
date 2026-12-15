import type { CloudCreation } from "@/lib/api/creations";
import { isHistoryDevice, isAspectRatioId, isRatioAllowedForDevice, DEVICE_PRESET_RATIO } from "@/lib/sizes";
import { findStyle } from "@/lib/styles";
import type { StudioRestoreRequest } from "./restore";
import type { VideoCreditsDraft } from "./credits-resume";

const KEY = "wallhaze:creation-restore:v1";
const TTL = 60_000;
type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;
type Media = "image" | "video";
export const VIDEO_CREATION_RESTORE_EVENT = "wallhaze:studio:video-creation-restore";
export type CreationRestore = { media: "image"; draft: StudioRestoreRequest } | { media: "video"; draft: VideoCreditsDraft };
type Ticket = { id: string; media: Media; expires: number };

function validId(id: unknown): id is string {
  return typeof id === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(id);
}
export function creationRestoreHref(media: Media) {
  return media === "video" ? "/studio?media=video&resume=creation" : "/studio?resume=creation";
}
/** Only an opaque, short-lived lookup ticket, never prompts or media URLs. */
export function saveCreationTicket(storage: StorageLike, id: string, media: Media, now = Date.now()) {
  try {
    storage.removeItem(KEY);
    if (!validId(id) || (media !== "image" && media !== "video")) return false;
    storage.setItem(KEY, JSON.stringify({ id, media, expires: now + TTL }));
    return true;
  } catch { return false; }
}
export function takeCreationTicket(storage: StorageLike, media: Media, now = Date.now()): Ticket | null {
  try {
    const raw = storage.getItem(KEY);
    storage.removeItem(KEY);
    if (!raw || raw.length > 512) return null;
    const value = JSON.parse(raw);
    if (!validId(value.id) || value.media !== media || !Number.isFinite(value.expires)
      || value.expires <= now || value.expires > now + TTL) return null;
    return { id: value.id, media, expires: value.expires };
  } catch { return null; }
}
/** The caller MUST fetch the record using the existing authenticated, owner-scoped
 * GET endpoint. Do not use result URLs, source IDs or output pixels as inputs. */
export function resolveCreationRestore(record: CloudCreation, ticket: Ticket): CreationRestore | null {
  if (record.id !== ticket.id || record.mediaType !== ticket.media || record.status !== "succeeded"
    || !isHistoryDevice(record.device)) return null;
  const device = record.device;
  const ratio = isAspectRatioId(record.ratio) && (ticket.media === "video" || isRatioAllowedForDevice(device, record.ratio))
    ? record.ratio : DEVICE_PRESET_RATIO[device];
  const styleId = findStyle(record.styleId ?? "")?.id ?? null;
  const prompt = typeof record.prompt === "string" ? record.prompt.slice(0, 800) : "";
  if (ticket.media === "image") {
    return {media:"image", draft:{ resumeCreation:true, prompt, styleId, device, ratio, presetId:null, ref:null, createSimilar:null }};
  }
  const duration = record.durationSeconds;
  if (duration !== 3 && duration !== 4 && duration !== 5) return null;
  return {media:"video", draft:{prompt, motionPrompt:typeof record.motionPrompt === "string" ? record.motionPrompt.slice(0,500) : "", styleId, device, ratio, duration, sourceMode:"text"}};
}

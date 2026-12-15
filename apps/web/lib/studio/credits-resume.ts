import { buildCreateSimilarHref, buildStudioRestoreHref, parseStudioRestore, type StudioRestoreRequest } from "@/lib/studio/restore";
import { isHistoryDevice, ASPECT_RATIOS, type HistoryDevice, type AspectRatioId } from "@/lib/sizes";
import { findStyle } from "@/lib/styles";
import type { VideoDurationSeconds } from "@wallhaze/contracts";

const KEY = "wallhaze:credits-resume:v1";
const TTL = 2 * 60 * 60 * 1000;
export interface CreditsDraftInput {
  prompt: string;
  styleId: string | null;
  device: HistoryDevice;
  ratio: AspectRatioId;
  presetId: string | null;
  similar?: { wallpaperId: string; variantId: string; refPath: string | null } | null;
}
type DraftStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** Explicit top-up handoff only. No uploaded bytes, payment tokens or result URLs. */
export function saveCreditsDraft(input: CreditsDraftInput, storage: DraftStorage, now = Date.now()): boolean {
  try {
    const similar = input.similar?.refPath ? buildCreateSimilarHref({
      wallpaperId: input.similar.wallpaperId, variantId: input.similar.variantId, ref: input.similar.refPath,
      device: input.device, ratio: input.ratio,
    }) : null;
    const href = similar ?? buildStudioRestoreHref({ prompt: "", styleId: input.styleId, device: input.device, ratio: input.ratio });
    const params = new URL(href, "https://wallhaze.com").searchParams;
    params.set("prompt", input.prompt.slice(0, 800));
    if (input.presetId) params.set("preset", input.presetId);
    storage.setItem(KEY, JSON.stringify({query: params.toString(), expires: now + TTL}));
    return true;
  } catch { return false; }
}

export function readCreditsDraft(storage: DraftStorage, consume = false, now = Date.now()): StudioRestoreRequest | null {
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return null;
    const value = JSON.parse(raw);
    if (value.media === "video") return null;
    if (typeof value.query !== "string" || value.query.length > 6000 || !Number.isFinite(value.expires) || value.expires <= now || value.expires > now + TTL) {
      storage.removeItem(KEY);
      return null;
    }
    const request = parseStudioRestore(new URLSearchParams(value.query));
    if (consume) storage.removeItem(KEY);
    return request.device ? { ...request, resumeCredits: true } : null;
  } catch { return null; }
}

export interface VideoCreditsDraft {
  prompt: string;
  motionPrompt: string;
  styleId: string | null;
  device: HistoryDevice;
  ratio: AspectRatioId;
  duration: VideoDurationSeconds;
  sourceMode: "text" | "image";
}

/** The latest explicit top-up draft replaces the previous one, regardless of mode.
 * No private creation IDs, uploads, URLs, results or checkout identifiers are stored.
 */
export function saveVideoCreditsDraft(input: VideoCreditsDraft, storage: DraftStorage, now = Date.now()): boolean {
  try {
    const draft = {
      prompt: input.prompt.slice(0, 800), motionPrompt: input.motionPrompt.slice(0, 500),
      styleId: input.styleId, device: input.device, ratio: input.ratio,
      duration: input.duration, sourceMode: input.sourceMode,
    };
    storage.setItem(KEY, JSON.stringify({media:"video", draft, expires:now+TTL}));
    return true;
  } catch { return false; }
}

export function readVideoCreditsDraft(storage: DraftStorage, consume = false, now = Date.now()): VideoCreditsDraft | null {
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return null;
    const value = JSON.parse(raw);
    if (value.media !== "video") return null;
    if (!Number.isFinite(value.expires) || value.expires <= now || value.expires > now + TTL) {
      storage.removeItem(KEY);
      return null;
    }
    const d = value.draft;
    if (!d || typeof d.prompt !== "string" || d.prompt.length > 800 || typeof d.motionPrompt !== "string" || d.motionPrompt.length > 500
      || !isHistoryDevice(d.device) || !ASPECT_RATIOS.some(r=>r.id===d.ratio)
      || (d.duration !== 3 && d.duration !== 4 && d.duration !== 5) || (d.sourceMode !== "text" && d.sourceMode !== "image")
      || (d.styleId !== null && (typeof d.styleId !== "string" || !findStyle(d.styleId)))) return null;
    if (consume) storage.removeItem(KEY);
    return {prompt:d.prompt,motionPrompt:d.motionPrompt,styleId:d.styleId,device:d.device,ratio:d.ratio,duration:d.duration,sourceMode:d.sourceMode};
  } catch { return null; }
}

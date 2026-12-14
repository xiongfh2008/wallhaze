import { buildCreateSimilarHref, buildStudioRestoreHref, parseStudioRestore, type StudioRestoreRequest } from "@/lib/studio/restore";
import type { HistoryDevice, AspectRatioId } from "@/lib/sizes";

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
    if (typeof value.query !== "string" || value.query.length > 6000 || !Number.isFinite(value.expires) || value.expires <= now || value.expires > now + TTL) {
      storage.removeItem(KEY);
      return null;
    }
    const request = parseStudioRestore(new URLSearchParams(value.query));
    if (consume) storage.removeItem(KEY);
    return request.device ? { ...request, resumeCredits: true } : null;
  } catch { return null; }
}

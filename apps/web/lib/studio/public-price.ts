import type { CreditsPricing } from "@/lib/api/credits";

/** A quote for a new still image, not a video or a guaranteed charge. */
export function publicStillCreationPrice(pricing: Pick<CreditsPricing, "creditsPerGeneration" | "studioPublic" | "paused" | "generationMode"> | null | undefined): number | null {
  if (!pricing || pricing.studioPublic !== true || pricing.paused !== false || pricing.generationMode !== "live") return null;
  return Number.isSafeInteger(pricing.creditsPerGeneration) && pricing.creditsPerGeneration > 0
    ? pricing.creditsPerGeneration : null;
}

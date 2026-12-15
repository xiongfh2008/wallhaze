import { describe, expect, it } from "vitest";
import { publicStillCreationPrice } from "@/lib/studio/public-price";

describe("public still creation price", () => {
  const live = { creditsPerGeneration: 3, studioPublic: true, paused: false, generationMode: "live" as const };
  it("only shows a positive integer from an explicitly open live service", () => {
    expect(publicStillCreationPrice(live)).toBe(3);
    for (const value of [0, -1, 0.5, NaN, Infinity]) expect(publicStillCreationPrice({ ...live, creditsPerGeneration: value })).toBeNull();
  });
  it("fails closed when the live service cannot be confirmed", () => {
    for (const pricing of [null, undefined, { ...live, studioPublic: false }, { ...live, paused: true }, { ...live, paused: undefined }, { ...live, generationMode: "mock" as const }]) expect(publicStillCreationPrice(pricing)).toBeNull();
  });
});

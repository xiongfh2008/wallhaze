// Editorial tags based on the checked-in artwork descriptions, not an AI
// classifier or a measured dominant-color palette. Missing labels stay unknown.
export const FACETS = {
  color: ["blue", "purple", "pink", "black", "yellow"],
  scene: ["night", "rain", "forest", "ocean", "animals", "characters", "vehicles"],
  mood: ["cozy", "dreamy", "playful", "dark"],
} as const;
export type FacetGroup = keyof typeof FACETS;
type Tag = (typeof FACETS)[FacetGroup][number];
export type FacetSelection = Record<FacetGroup, string>;
export const EMPTY_FACETS: FacetSelection = { color: "", scene: "", mood: "" };

const tags: Record<string, readonly Tag[]> = {
  "sakura-nights": ["night", "characters"],
  "haze-room": ["pink", "dreamy"],
  "stillwater-night": ["blue", "night", "forest"],
  "tokyo-neon-rain-night": ["blue", "purple", "rain"],
  "synthwave-car-sunset": ["vehicles"],
  "neon-motorcycle-night": ["vehicles"],
  "amoled-violet-halo": ["purple", "black", "dark"],
  "b2-galaxy-river-mountain": ["night", "dreamy"],
  "b2-amoled-obsidian-wave": ["purple", "blue", "black", "dark"],
  "b2-cyber-alley-cat": ["animals"],
  "b2-lofi-rain-window": ["rain", "animals", "cozy"],
  "b2-magic-forest-well": ["forest", "dreamy"],
  "b2-dreamcore-doorfield": ["dreamy"],
  "b2-magic-forest-clearing": ["forest", "dreamy"],
  "color-burst-puppy": ["blue", "pink", "yellow", "animals", "playful"],
  "sunny-headphones-smile": ["blue", "yellow", "characters", "playful"],
  "seaside-daydream-boy": ["blue", "ocean", "characters"],
  "adventure-goggles-cat": ["blue", "animals", "playful"],
  "spinning-into-sunshine": ["blue", "characters", "playful"],
  "room-for-a-happy-dance": ["blue", "characters", "playful"],
  "one-bright-step": ["blue", "characters", "playful"],
};
export function wallpaperTags(id: string): readonly Tag[] {
  return Object.hasOwn(tags, id) ? tags[id] : [];
}
export function matchesFacets(id: string, selection: FacetSelection) {
  const values = wallpaperTags(id);
  return (Object.keys(FACETS) as FacetGroup[]).every(group =>
    !selection[group] || values.some(tag => tag === selection[group])
  );
}

// Dates refer to the documented public release, not generation/creation
// dates. 070f5aa and d645a10 (Nov 15), 9bcdec4 and b3beb26 (Nov 14).
const releases: readonly { date: string; ids: readonly string[] }[] = [
  { date: "2026-11-15", ids: ["sunny-headphones-smile", "seaside-daydream-boy",
    "adventure-goggles-cat", "spinning-into-sunshine", "room-for-a-happy-dance", "one-bright-step"] },
  { date: "2026-11-14", ids: ["color-burst-puppy", "sunshine-puppy-portrait",
    "astral-drift", "bloom-wash", "charcoal-sea", "chrome-orbit", "crane-pine",
    "dawn-lake", "floating-isles", "graphite-valley", "haze-room", "impasto-night",
    "liquid-ribbons", "mirror-desert", "nebula-city", "neon-rain", "pixel-skyline",
    "ring-station", "sakura-nights", "storm-ridge", "twilight-peaks", "violet-orb"] },
];
export function publicReleaseDate(id: string): string | null {
  return releases.find(batch => batch.ids.includes(id))?.date ?? null;
}
export function sortDocumentedReleases<T extends { id: string }>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => (publicReleaseDate(b.id) ?? "").localeCompare(publicReleaseDate(a.id) ?? ""));
}

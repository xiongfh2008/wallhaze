// Editorial tags based on the checked-in artwork descriptions, not an AI
// classifier or a measured dominant-color palette. Missing labels stay unknown.
export const FACETS = {
  color: ["blue", "purple", "pink", "black", "yellow", "green", "red", "orange", "white"],
  scene: ["night", "rain", "forest", "ocean", "animals", "characters", "vehicles", "city", "space", "mountains", "water", "sky", "flowers", "architecture", "abstract", "desert"],
  mood: ["cozy", "dreamy", "playful", "dark"],
} as const;
export type FacetGroup = keyof typeof FACETS;
type Tag = (typeof FACETS)[FacetGroup][number];
export type FacetSelection = Record<FacetGroup, string>;
export const EMPTY_FACETS: FacetSelection = { color: "", scene: "", mood: "" };

const tags: Record<string, readonly Tag[]> = {
  "sunlit-arches-pool-h18a8f542b4": ["yellow","orange","blue","water","sky","architecture","dreamy"],
  "shooting-star-observatory-heaca8cc45a": ["blue","purple","red","night","sky","space","mountains","characters","dreamy"],
  "sea-turtle-light-shafts-hf719045b83": ["blue","green","animals","ocean","water"],
  "sea-train-sunset-hc61a365094": ["blue","orange","sky","vehicles","flowers","ocean","dreamy"],
  "sakura-neon-rain-sports-car-hd2e775d370": ["pink","blue","vehicles","rain","night","flowers","architecture"],
  "pastel-stairs-cloud-h7123439929": ["pink","green","blue","white","sky","architecture","dreamy"],
  "paper-snowman-cardinal-h8e6543b57a": ["red","white","green","forest","animals","playful"],
  "misty-forest-waterfall-hd06d016d71": ["green","white","water","forest"],
  "maple-bridge-traveler-hbe5d37e05c": ["orange","red","yellow","forest","water","characters","dreamy"],
  "lantern-lane-christmas-tree-h8b4f7feae8": ["blue","yellow","red","white","forest","night","architecture","cozy"],
  "jellyfish-midnight-corridor-h0eae9db78c": ["pink","purple","blue","night","water","architecture","animals","dreamy"],
  "greenhouse-flower-keeper-h8779edbf90": ["green","yellow","pink","blue","flowers","characters","architecture","playful"],
  "glacier-blue-rally-h1741db6505": ["blue","white","yellow","vehicles","forest"],
  "ginger-cat-koi-garden-hb5cdeeae5d": ["orange","blue","green","animals","water","flowers","cozy"],
  "fox-christmas-snow-globe-hef5714072e": ["green","orange","yellow","black","animals","cozy"],
  "emerald-fastback-light-hf504e03c1e": ["green","black","vehicles","dark"],
  "crimson-coupe-coastal-pass-ha2d16f8d95": ["red","vehicles","ocean","sky"],
  "cloud-whale-wildflower-field-h2ff926ec7d": ["blue","white","green","red","sky","flowers","dreamy"],
  "christmas-velvet-bow-h20142c57de": ["red","green","yellow","cozy"],
  "amber-ridge-caravan-h46b8f3d8e0": ["orange","yellow","desert","animals"],
  "amber-coupe-salt-flats-h477bd60d0f": ["orange","black","vehicles","desert"],
  "alpine-lake-sunrise-h759cb58638": ["green","blue","mountains","forest","water","sky","flowers"],
  "sakura-nights": ["night","characters","flowers"],
  "neon-rain": ["city","rain"],
  "floating-isles": ["sky","water","dreamy"],
  "twilight-peaks": ["mountains"],
  "violet-orb": ["purple","abstract","dark"],
  "mirror-desert": ["desert","sky","dreamy"],
  "nebula-city": ["purple","sky","city","space"],
  "astral-drift": ["purple","space","characters"],
  "liquid-ribbons": ["purple","abstract","dark"],
  "storm-ridge": ["mountains","sky","dark"],
  "chrome-orbit": ["purple","abstract"],
  "haze-room": ["pink","dreamy","architecture","sky"],
  "ring-station": ["purple","space"],
  "dawn-lake": ["mountains","water"],
  "graphite-valley": ["forest","mountains","animals"],
  "charcoal-sea": ["ocean"],
  "crane-pine": ["animals","forest"],
  "bloom-wash": ["purple","mountains","flowers"],
  "impasto-night": ["purple","night","sky"],
  "pixel-skyline": ["purple","night","city"],
  "sakura-dream": ["pink","blue","flowers","sky"],
  "galaxy-tide": ["blue","green","space"],
  "stillwater-dawn": ["night","mountains","water","forest","dark"],
  "abyssal-bloom": ["orange","blue","ocean","animals"],
  "aurora-veil": ["green","pink","mountains","sky","water"],
  "quiet-geometry": ["white","black","architecture"],
  "dewline": ["green"],
  "poppy-field": ["red","white","flowers"],
  "soft-horizon": ["purple","abstract"],
  "nebula-drift": ["blue","green","space"],
  "stillwater-night": ["blue","night","forest","water","sky"],
  "hong-kong-rain": ["red","green","blue","rain","city"],
  "forest-rays": ["forest"],
  "quiet-bridge": ["architecture","water","night"],
  "jellyfish-deep": ["ocean","animals","dark"],
  "sunset-platform": ["orange","architecture","sky"],
  "aurora-veil-wide": ["green","purple","sky","forest"],
  "light-ribbons-wide": ["purple","abstract","dark"],
  "mecha-girl-neon-city": ["characters","city"],
  "tokyo-neon-rain-night": ["blue","purple","rain","city"],
  "starship-ring-planet": ["space","vehicles"],
  "gothic-castle-moonlight": ["architecture","night","sky","dark"],
  "sakura-tram-station": ["city","flowers","cozy"],
  "highway-sunset-classic-car": ["vehicles","desert","sky"],
  "dreamcore-floating-room": ["architecture","sky","dreamy"],
  "synthwave-car-sunset": ["vehicles","sky"],
  "dragon-sky-citadel": ["animals","architecture","sky","dark"],
  "pixel-rainy-city": ["rain","city"],
  "abandoned-manor-dread": ["architecture","dark"],
  "hypercar-scifi-city": ["vehicles","city"],
  "mystic-girl-night-sky": ["characters","night","sky"],
  "black-hole-voyage": ["space","vehicles"],
  "neon-motorcycle-night": ["vehicles","city"],
  "skydeck-future-city": ["characters","city","sky"],
  "samurai-shrine-rain": ["red","characters","architecture","rain"],
  "starlit-glowing-ocean": ["night","ocean","sky","vehicles","dreamy"],
  "clay-toon-cozy-world": ["architecture","cozy","playful"],
  "amoled-violet-halo": ["purple","black","dark","abstract"],
  "deep-sea-glow-cosmos": ["ocean","animals","dreamy"],
  "anime-bedroom-cityscape": ["architecture","city","night","cozy"],
  "retro-motel-alien-sky": ["desert","architecture","sky"],
  "ukiyo-anime-fusion": ["ocean","city"],
  "b2-mecha-battleline": ["characters","city"],
  "b2-cyber-nightmarket": ["black","night","city","water"],
  "b2-interstellar-gate": ["space","vehicles"],
  "b2-dark-citadel-throne": ["architecture","dark"],
  "b2-jp-aesthetic-alley": ["architecture","mountains","sky"],
  "b2-vaporwave-mall": ["pink","architecture","water"],
  "b2-dreamcore-playground": ["sky","dreamy"],
  "b2-gothic-cathedral": ["architecture","night","dark"],
  "b2-roadmovie-dusk": ["vehicles","sky"],
  "b2-samurai-standoff": ["characters","forest","sky"],
  "b2-pixel-arcade-world": ["sky","architecture"],
  "b2-race-future-circuit": ["vehicles"],
  "b2-galaxy-river-mountain": ["night","dreamy","space","mountains","water"],
  "b2-magic-forest-spirits": ["forest","dreamy"],
  "b2-amoled-obsidian-wave": ["purple","blue","black","dark","abstract"],
  "b2-anime-festival-night": ["characters","city","night","cozy"],
  "b2-mech-pilot-gaze": ["characters"],
  "b2-cyber-alley-cat": ["animals","city"],
  "b2-lofi-rain-window": ["rain","animals","cozy","architecture"],
  "b2-galaxy-cliff-temple": ["space","architecture","sky"],
  "b2-magic-forest-well": ["forest","dreamy","architecture"],
  "b2-vaporwave-bust": ["characters","architecture"],
  "b2-dreamcore-doorfield": ["dreamy","sky"],
  "b2-magic-forest-clearing": ["forest","dreamy"],
  "color-burst-puppy": ["blue","pink","yellow","animals","playful","white","orange"],
  "sunshine-puppy-portrait": ["white","yellow","pink","animals","playful"],
  "sunny-headphones-smile": ["blue","yellow","characters","playful"],
  "seaside-daydream-boy": ["blue","ocean","characters","sky","white"],
  "adventure-goggles-cat": ["blue","animals","playful","red"],
  "spinning-into-sunshine": ["blue","characters","playful","white"],
  "room-for-a-happy-dance": ["blue","characters","playful","white"],
  "one-bright-step": ["blue","characters","playful","white"],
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

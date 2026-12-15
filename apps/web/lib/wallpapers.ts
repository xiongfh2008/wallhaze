import {
  WALLPAPER_STYLES,
  type StyleCategory,
  type StyleId,
  type WallStyle,
} from "@/lib/styles";
import {
  aspectRatioValue,
  nativeDevicesFor,
  type DeviceCategory,
} from "@/lib/media";

/**
 * Static preset wallpapers for the Wallpaper Gallery.
 * Pure data — no database, no external API. A future data source only needs
 * to replace this module, not the UI that consumes it.
 *
 * Image policy: every entry must point at a verified real artwork URL.
 * Verified sources (rechecked 2026-10-16): the remote generator still serves
 * its shared "generating" placeholder for prompts it has never produced
 * (301 → …/page_image/default.jpeg, same placeholder MD5 as below), so
 * remote entries only reuse artwork that already exists on the image CDN
 * (popular-style canonical images plus the hero/demo constants). Styles
 * armed later use verified local assets from public/images/styles/.
 */

/**
 * Licensing status of a static gallery wallpaper.
 *
 * The original 39 preset artworks remain "review-pending" (no per-file
 * license evidence). New additions are either "verified" CC0/public-domain
 * photos with a traceable source, or explicitly "self-authored" procedural
 * art. The UI must never present an unverified file as commercial-use ready.
 */
export type WallpaperLicenseStatus =
  | "review-pending"
  | "verified"
  | "self-authored";

/** Traceable source for a licensed photo wallpaper. */
export interface WallpaperSource {
  title: string;
  pageUrl: string;
  author: string;
  license: string;
  licenseUrl: string | null;
}

/** A gallery entry as consumed by the UI — every field is resolved. */
export interface PresetWallpaper {
  /** Stable, URL-safe identifier — doubles as the /wallpapers/[slug] param. */
  id: string;
  title: string;
  /** References an existing entry of WALLPAPER_STYLES — never a new style. */
  styleId: StyleId;
  /**
   * Public image URL, or null when the artwork is not cleared for public
   * display. A null value is a hard UI signal: render a gradient placeholder,
   * never fetch a hidden/legacy file.
   */
  image: string | null;
  /** Fallback gradient, taken from the linked style (single source of truth). */
  gradient: string;
  alt: string;
  /** Per-wallpaper licensing status. Defaults to "review-pending". */
  license: WallpaperLicenseStatus;
  /** Server-publishable rights decision mirrored for the UI. */
  reviewStatus: "pending" | "verified" | "restricted" | "rejected" | "removed";
  /** True only when a cleared file may be shown publicly. */
  canPubliclyDisplay: boolean;
  /** True only when the cleared file may be offered as a download. */
  canOfferDownload: boolean;
  /** Present for licensed photo assets; absent for self-authored art. */
  source?: WallpaperSource;
  /** Static gallery media metadata, measured from the actual file. */
  mediaType: "image";
  width: number;
  height: number;
  aspectRatio: number;
  /** Native device class derived from actual width/height; no fake variants. */
  nativeDevices: DeviceCategory[];
}

/**
 * Authoring shape: `imageOverride` swaps in another verified artwork
 * (e.g. HERO_IMAGE / DEMO_SAMPLE_IMAGE) instead of the style's canonical one;
 * `license` opts a seed out of the "review-pending" default once audited.
 */
interface PresetWallpaperSeed {
  id: string;
  title: string;
  styleId: StyleId;
  alt: string;
  imageOverride?: string;
  license?: WallpaperLicenseStatus;
  /** Display-only: the asset is public but download is withheld (2026-10-31). */
  displayOnly?: boolean;
  source?: WallpaperSource;
}

const IMAGE_DIMENSIONS: Record<string, { width: number; height: number }> = {
  "sunlit-arches-pool-h18a8f542b4": { width: 941, height: 1672 },
  "shooting-star-observatory-heaca8cc45a": { width: 941, height: 1672 },
  "sea-turtle-light-shafts-hf719045b83": { width: 941, height: 1672 },
  "sea-train-sunset-hc61a365094": { width: 941, height: 1672 },
  "sakura-neon-rain-sports-car-hd2e775d370": { width: 941, height: 1672 },
  "pastel-stairs-cloud-h7123439929": { width: 941, height: 1672 },
  "paper-snowman-cardinal-h8e6543b57a": { width: 941, height: 1672 },
  "misty-forest-waterfall-hd06d016d71": { width: 941, height: 1672 },
  "maple-bridge-traveler-hbe5d37e05c": { width: 941, height: 1672 },
  "lantern-lane-christmas-tree-h8b4f7feae8": { width: 941, height: 1672 },
  "jellyfish-midnight-corridor-h0eae9db78c": { width: 941, height: 1672 },
  "greenhouse-flower-keeper-h8779edbf90": { width: 941, height: 1672 },
  "glacier-blue-rally-h1741db6505": { width: 941, height: 1672 },
  "ginger-cat-koi-garden-hb5cdeeae5d": { width: 941, height: 1672 },
  "fox-christmas-snow-globe-hef5714072e": { width: 941, height: 1672 },
  "emerald-fastback-light-hf504e03c1e": { width: 941, height: 1672 },
  "crimson-coupe-coastal-pass-ha2d16f8d95": { width: 941, height: 1672 },
  "cloud-whale-wildflower-field-h2ff926ec7d": { width: 941, height: 1672 },
  "christmas-velvet-bow-h20142c57de": { width: 941, height: 1672 },
  "amber-ridge-caravan-h46b8f3d8e0": { width: 941, height: 1672 },
  "amber-coupe-salt-flats-h477bd60d0f": { width: 941, height: 1672 },
  "alpine-lake-sunrise-h759cb58638": { width: 941, height: 1672 },
  "sakura-nights": { width: 768, height: 1376 },
  "neon-rain": { width: 768, height: 1376 },
  "floating-isles": { width: 768, height: 1376 },
  "twilight-peaks": { width: 768, height: 1376 },
  "violet-orb": { width: 768, height: 1376 },
  "mirror-desert": { width: 768, height: 1376 },
  "nebula-city": { width: 1376, height: 768 },
  "astral-drift": { width: 768, height: 1376 },
  "liquid-ribbons": { width: 576, height: 1024 },
  "storm-ridge": { width: 576, height: 1024 },
  "chrome-orbit": { width: 576, height: 1024 },
  "haze-room": { width: 576, height: 1024 },
  "ring-station": { width: 576, height: 1024 },
  "dawn-lake": { width: 576, height: 1024 },
  "graphite-valley": { width: 576, height: 1024 },
  "charcoal-sea": { width: 576, height: 1024 },
  "crane-pine": { width: 576, height: 1024 },
  "bloom-wash": { width: 576, height: 1024 },
  "impasto-night": { width: 576, height: 1024 },
  "pixel-skyline": { width: 576, height: 1024 },
  "neon-alley": { width: 576, height: 1024 },
  "crimson-keep": { width: 576, height: 1024 },
  "the-drifter": { width: 576, height: 1024 },
  "the-unseen": { width: 576, height: 1024 },
  "tape-07": { width: 576, height: 1024 },
  "wrong-room": { width: 576, height: 1024 },
  "melting-hour": { width: 576, height: 1024 },
  "cursed-grove": { width: 576, height: 1024 },
  "ash-highway": { width: 576, height: 1024 },
  "after-class": { width: 576, height: 1024 },
  "the-circle": { width: 576, height: 1024 },
  "last-train": { width: 576, height: 1024 },
  "petal-bloom": { width: 576, height: 1024 },
  "ignition": { width: 576, height: 1024 },
  "cloud-friends": { width: 576, height: 1024 },
  "rooftop-duel": { width: 576, height: 1024 },
  "hangar-rain": { width: 576, height: 1024 },
  "great-wave": { width: 576, height: 1024 },
  "sunset-cafe": { width: 576, height: 1024 },
  "sakura-dream": { width: 1080, height: 1440 },
  "galaxy-tide": { width: 1080, height: 1440 },
  "stillwater-dawn": { width: 1080, height: 1440 },
  "abyssal-bloom": { width: 1080, height: 1440 },
  "aurora-veil": { width: 1080, height: 1440 },
  "quiet-geometry": { width: 1080, height: 1440 },
  "dewline": { width: 1080, height: 1440 },
  "poppy-field": { width: 1080, height: 1440 },
  "soft-horizon": { width: 1080, height: 1440 },
  "nebula-drift": { width: 1920, height: 1080 },
  "stillwater-night": { width: 1920, height: 1080 },
  "hong-kong-rain": { width: 1920, height: 1080 },
  "forest-rays": { width: 1920, height: 1080 },
  "quiet-bridge": { width: 1920, height: 1080 },
  "jellyfish-deep": { width: 1920, height: 1080 },
  "sunset-platform": { width: 1920, height: 1080 },
  "aurora-veil-wide": { width: 1920, height: 1080 },
  "light-ribbons-wide": { width: 1920, height: 1080 },
  "mecha-girl-neon-city": { width: 1536, height: 864 },
  "tokyo-neon-rain-night": { width: 1536, height: 864 },
  "starship-ring-planet": { width: 1536, height: 864 },
  "gothic-castle-moonlight": { width: 1536, height: 864 },
  "sakura-tram-station": { width: 864, height: 1536 },
  "highway-sunset-classic-car": { width: 1536, height: 864 },
  "dreamcore-floating-room": { width: 1536, height: 1152 },
  "synthwave-car-sunset": { width: 864, height: 1536 },
  "dragon-sky-citadel": { width: 1536, height: 864 },
  "pixel-rainy-city": { width: 1536, height: 864 },
  "abandoned-manor-dread": { width: 1536, height: 864 },
  "hypercar-scifi-city": { width: 1536, height: 864 },
  "mystic-girl-night-sky": { width: 864, height: 1536 },
  "black-hole-voyage": { width: 1536, height: 864 },
  "neon-motorcycle-night": { width: 1536, height: 864 },
  "skydeck-future-city": { width: 1536, height: 864 },
  "samurai-shrine-rain": { width: 864, height: 1536 },
  "starlit-glowing-ocean": { width: 864, height: 1536 },
  "clay-toon-cozy-world": { width: 1536, height: 1152 },
  "amoled-violet-halo": { width: 1536, height: 864 },
  "deep-sea-glow-cosmos": { width: 1536, height: 864 },
  "anime-bedroom-cityscape": { width: 864, height: 1536 },
  "retro-motel-alien-sky": { width: 1536, height: 864 },
  "ukiyo-anime-fusion": { width: 1536, height: 864 },
  "b2-mecha-battleline": { width: 1536, height: 864 },
  "b2-cyber-nightmarket": { width: 1536, height: 864 },
  "b2-interstellar-gate": { width: 1536, height: 864 },
  "b2-dark-citadel-throne": { width: 1536, height: 864 },
  "b2-jp-aesthetic-alley": { width: 1536, height: 864 },
  "b2-vaporwave-mall": { width: 1536, height: 864 },
  "b2-dreamcore-playground": { width: 1536, height: 864 },
  "b2-gothic-cathedral": { width: 1536, height: 864 },
  "b2-roadmovie-dusk": { width: 1536, height: 864 },
  "b2-samurai-standoff": { width: 1536, height: 864 },
  "b2-pixel-arcade-world": { width: 1536, height: 864 },
  "b2-race-future-circuit": { width: 1536, height: 864 },
  "b2-galaxy-river-mountain": { width: 1536, height: 864 },
  "b2-magic-forest-spirits": { width: 1536, height: 864 },
  "b2-amoled-obsidian-wave": { width: 1536, height: 864 },
  "b2-anime-festival-night": { width: 1536, height: 864 },
  "b2-mech-pilot-gaze": { width: 864, height: 1536 },
  "b2-cyber-alley-cat": { width: 864, height: 1536 },
  "b2-lofi-rain-window": { width: 864, height: 1536 },
  "b2-galaxy-cliff-temple": { width: 864, height: 1536 },
  "b2-magic-forest-well": { width: 864, height: 1536 },
  "b2-vaporwave-bust": { width: 864, height: 1536 },
  "b2-dreamcore-doorfield": { width: 1536, height: 1152 },
  "b2-magic-forest-clearing": { width: 1536, height: 1152 },
  "color-burst-puppy": { width: 928, height: 1232 },
  "sunshine-puppy-portrait": { width: 928, height: 1232 },
  "sunny-headphones-smile": { width: 1440, height: 2560 },
  "seaside-daydream-boy": { width: 3708, height: 2086 },
  "adventure-goggles-cat": { width: 2048, height: 2732 },
  "spinning-into-sunshine": { width: 1086, height: 1448 },
  "room-for-a-happy-dance": { width: 1672, height: 941 },
  "one-bright-step": { width: 941, height: 1672 },
};

const STYLE_BY_ID = new Map<StyleId, WallStyle>(
  WALLPAPER_STYLES.map((style): [StyleId, WallStyle] => [style.id, style])
);

function resolveWallpaper(seed: PresetWallpaperSeed): PresetWallpaper {
  const style = STYLE_BY_ID.get(seed.styleId);
  if (!style) {
    throw new Error(
      `[wallpapers] Seed "${seed.id}" references unknown style "${seed.styleId}".`
    );
  }
  const license = seed.license ?? "review-pending";
  const pending = license === "review-pending";
  // A pending entry deliberately carries no image URL at all. That keeps
  // legacy local paths and remote generator URLs out of the HTML/bundle even
  // though the seed may still document them for the audit trail.
  const image = pending ? null : (seed.imageOverride ?? style.image ?? null);
  if (!pending && !image) {
    throw new Error(
      `[wallpapers] Seed "${seed.id}" has no resolvable cleared image (styleId: ${seed.styleId}).`
    );
  }
  const dimensions = IMAGE_DIMENSIONS[seed.id];
  if (!dimensions) {
    throw new Error(`[wallpapers] Seed "${seed.id}" has no measured dimensions.`);
  }
  // Display and download are independent decisions:
  //   - review-pending → both false (hidden entirely)
  //   - displayOnly: true → display yes, download no
  //   - default (verified/self-authored) → both true
  const canPubliclyDisplay = !pending;
  const canOfferDownload = !pending && !seed.displayOnly;
  return {
    id: seed.id,
    title: seed.title,
    styleId: seed.styleId,
    image,
    gradient: style.gradient,
    alt: seed.alt,
    license,
    reviewStatus: pending ? "pending" : "verified",
    canPubliclyDisplay,
    canOfferDownload,
    ...(seed.source ? { source: seed.source } : {}),
    mediaType: "image",
    width: dimensions.width,
    height: dimensions.height,
    aspectRatio: aspectRatioValue(dimensions.width, dimensions.height),
    nativeDevices: nativeDevicesFor(dimensions.width, dimensions.height),
  };
}

const SEEDS = [
  {
    id: "sakura-nights",
    title: "Sakura Nights",
    styleId: "anime",
    alt: "Anime wallpaper of a girl beneath glowing cherry blossoms at night",
    imageOverride: "/images/wallpapers/sakura-nights.jpg",
    license: "self-authored",
  },
  {
    id: "neon-rain",
    title: "Neon Rain",
    styleId: "cyberpunk",
    alt: "Cyberpunk wallpaper of a neon-lit city street in the rain",
    imageOverride: "/images/wallpapers/neon-rain.jpg",
    license: "self-authored",
  },
  {
    id: "floating-isles",
    title: "Floating Isles",
    styleId: "fantasy",
    alt: "Fantasy wallpaper of floating islands with glowing waterfalls",
    imageOverride: "/images/wallpapers/floating-isles.jpg",
    license: "self-authored",
  },
  {
    id: "twilight-peaks",
    title: "Twilight Peaks",
    styleId: "nature",
    alt: "Nature wallpaper of misty mountain peaks at twilight",
    imageOverride: "/images/wallpapers/twilight-peaks.jpg",
    license: "self-authored",
  },
  {
    id: "violet-orb",
    title: "Violet Orb",
    styleId: "minimalist",
    alt: "Minimalist wallpaper of a glowing violet orb on a dark background",
    imageOverride: "/images/wallpapers/violet-orb.jpg",
    license: "self-authored",
  },
  {
    id: "mirror-desert",
    title: "Mirror Desert",
    styleId: "surreal",
    alt: "Surreal wallpaper of a giant moon above a mirror-like desert",
    imageOverride: "/images/wallpapers/mirror-desert.jpg",
    license: "self-authored",
  },
  {
    id: "nebula-city",
    title: "Nebula City",
    styleId: "sci-fi",
    alt: "Sci-fi wallpaper of a violet nebula sky above a futuristic city with glowing purple lights",
    imageOverride: "/images/wallpapers/nebula-city.jpg",
    license: "self-authored",
  },
  {
    id: "astral-drift",
    title: "Astral Drift",
    styleId: "sci-fi",
    alt: "Sci-fi wallpaper of an astronaut floating in a glowing purple nebula surrounded by stars",
    imageOverride: "/images/wallpapers/astral-drift.jpg",
    license: "self-authored",
  },
  {
    id: "liquid-ribbons",
    title: "Liquid Ribbons",
    styleId: "abstract",
    alt: "Abstract wallpaper of flowing violet and magenta gradient ribbons in dark space",
    imageOverride: "/images/wallpapers/liquid-ribbons.jpg",
    license: "self-authored",
  },
  {
    id: "storm-ridge",
    title: "Storm Ridge",
    styleId: "dark",
    alt: "Dark wallpaper of a lone silhouette on a foggy ridge under storm clouds",
    imageOverride: "/images/wallpapers/storm-ridge.jpg",
    license: "self-authored",
  },
  {
    id: "chrome-orbit",
    title: "Chrome Orbit",
    styleId: "3d-art",
    alt: "3D wallpaper of an iridescent chrome torus and spheres on a violet backdrop",
    imageOverride: "/images/wallpapers/chrome-orbit.jpg",
    license: "self-authored",
  },
  {
    id: "haze-room",
    title: "Haze Room",
    styleId: "dreamcore",
    alt: "Dreamcore wallpaper of a pastel bedroom filled with pink haze and clouds",
    imageOverride: "/images/wallpapers/haze-room.jpg",
    license: "self-authored",
  },
  {
    id: "ring-station",
    title: "Ring Station",
    styleId: "sci-fi",
    alt: "Sci-fi wallpaper of a ringed space station orbiting a violet nebula planet",
    imageOverride: "/images/wallpapers/ring-station.jpg",
    license: "self-authored",
  },
  {
    id: "dawn-lake",
    title: "Dawn Lake",
    styleId: "photography",
    alt: "Photography wallpaper of a mirror-calm alpine lake at dawn",
    imageOverride: "/images/wallpapers/dawn-lake.jpg",
    license: "self-authored",
  },
  {
    id: "graphite-valley",
    title: "Graphite Valley",
    styleId: "pencil-sketch",
    alt: "Pencil sketch wallpaper of a misty forest valley with a deer",
    imageOverride: "/images/wallpapers/graphite-valley.jpg",
    license: "self-authored",
  },
  {
    id: "charcoal-sea",
    title: "Charcoal Sea",
    styleId: "charcoal-drawing",
    alt: "Charcoal wallpaper of a stormy seascape in bold smudged strokes",
    imageOverride: "/images/wallpapers/charcoal-sea.jpg",
    license: "self-authored",
  },
  {
    id: "crane-pine",
    title: "Crane & Pine",
    styleId: "ink-drawing",
    alt: "Ink wallpaper of a crane flying over pine branches in sumi-e style",
    imageOverride: "/images/wallpapers/crane-pine.jpg",
    license: "self-authored",
  },
  {
    id: "bloom-wash",
    title: "Bloom Wash",
    styleId: "watercolor",
    alt: "Watercolor wallpaper of violet mountains and blooming flowers in translucent washes",
    imageOverride: "/images/wallpapers/bloom-wash.jpg",
    license: "self-authored",
  },
  {
    id: "impasto-night",
    title: "Impasto Night",
    styleId: "oil-painting",
    alt: "Oil painting wallpaper of a swirling starry night over a violet valley",
    imageOverride: "/images/wallpapers/impasto-night.jpg",
    license: "self-authored",
  },
  {
    id: "pixel-skyline",
    title: "Pixel Skyline",
    styleId: "pixel-art",
    alt: "Pixel art wallpaper of a retro night city skyline under a purple sky",
    imageOverride: "/images/wallpapers/pixel-skyline.jpg",
    license: "self-authored",
  },
  {
    id: "neon-alley",
    title: "Neon Alley",
    styleId: "cinematic",
    alt: "Cinematic wallpaper of a rain-soaked neon alley in teal and orange",
  },
  {
    id: "crimson-keep",
    title: "Crimson Keep",
    styleId: "gothic-horror",
    alt: "Gothic horror wallpaper of a haunted castle under a blood-red moon",
  },
  {
    id: "the-drifter",
    title: "The Drifter",
    styleId: "supernatural-horror",
    alt: "Supernatural horror wallpaper of a ghost drifting through an abandoned asylum corridor",
  },
  {
    id: "the-unseen",
    title: "The Unseen",
    styleId: "cosmic-horror",
    alt: "Cosmic horror wallpaper of a colossal entity looming behind a purple nebula",
  },
  {
    id: "tape-07",
    title: "Tape 07",
    styleId: "analog-horror",
    alt: "Analog horror wallpaper of a grainy VHS security frame with a distorted figure",
  },
  {
    id: "wrong-room",
    title: "Wrong Room",
    styleId: "psychological-horror",
    alt: "Psychological horror wallpaper of an endless empty room with impossible angles",
  },
  {
    id: "melting-hour",
    title: "Melting Hour",
    styleId: "nightmare-surrealism",
    alt: "Nightmare surrealism wallpaper of a melting staircase in a crimson dreamscape",
  },
  {
    id: "cursed-grove",
    title: "Cursed Grove",
    styleId: "dark-fantasy",
    alt: "Dark fantasy wallpaper of cursed ruins watched by a glowing-eyed creature in a shadowy forest",
  },
  {
    id: "ash-highway",
    title: "Ash Highway",
    styleId: "post-apocalyptic",
    alt: "Post-apocalyptic wallpaper of fog-swallowed ruins along a cracked highway",
  },
  {
    id: "after-class",
    title: "After Class",
    styleId: "horror-anime",
    alt: "Horror anime wallpaper of a pale girl in a dark school corridor",
  },
  {
    id: "the-circle",
    title: "The Circle",
    styleId: "occult-ritual",
    alt: "Occult wallpaper of a glowing ritual circle ringed by candles in a stone crypt",
  },
  {
    id: "last-train",
    title: "Last Train",
    styleId: "retro-cel",
    alt: "Retro 90s anime wallpaper of a girl on a dusk train in vintage cel shading",
  },
  {
    id: "petal-bloom",
    title: "Petal Bloom",
    styleId: "shoujo",
    alt: "Shoujo anime wallpaper of a girl among pastel rose petals and sparkles",
  },
  {
    id: "ignition",
    title: "Ignition",
    styleId: "shonen",
    alt: "Shonen anime wallpaper of a hero mid-leap with a blazing energy trail",
  },
  {
    id: "cloud-friends",
    title: "Cloud Friends",
    styleId: "chibi",
    alt: "Chibi anime wallpaper of cute super-deformed characters on pastel clouds",
  },
  {
    id: "rooftop-duel",
    title: "Rooftop Duel",
    styleId: "manga",
    alt: "Manga wallpaper of a black-and-white sword duel with screentone shading",
  },
  {
    id: "hangar-rain",
    title: "Hangar Rain",
    styleId: "mecha",
    alt: "Mecha wallpaper of a colossal battle robot in a rainy launch hangar",
  },
  {
    id: "great-wave",
    title: "Great Wave",
    styleId: "ukiyo-e-anime",
    alt: "Ukiyo-e anime wallpaper of a kimono girl beneath an indigo wave and mount fuji",
  },
  {
    id: "sunset-cafe",
    title: "Sunset Cafe",
    styleId: "cozy-anime",
    alt: "Cozy anime wallpaper of a countryside cafe in warm sunset light",
  },
  // Licensed/photographic tablet and desktop additions. Every source was
  // checked as CC0 (or explicitly public domain) on Wikimedia Commons; the
  // files are reproducible crops, never stretched variants.
  {
    id: "sakura-dream",
    title: "Sakura Dream",
    styleId: "cinematic",
    alt: "Pink cherry blossoms against a soft blue sky",
    imageOverride: "/images/wallpapers/sakura-dream.jpg",
    license: "verified",
    source: {
          "title": "Cherry blossom against blue sky (Unsplash)",
          "author": "indah nur indaheart",
          "pageUrl": "https://commons.wikimedia.org/wiki/File:Cherry_blossom_against_blue_sky_(Unsplash).jpg",
          "license": "CC0",
          "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/"
    },
  },
  {
    id: "galaxy-tide",
    title: "Galaxy Tide",
    styleId: "starry-galaxy",
    alt: "Deep blue and green nebula clouds with dense star fields",
    license: "verified",
    source: {
          "title": "Carina Nebula in Hubble Palette",
          "author": "Dylan O'Donnell",
          "pageUrl": "https://commons.wikimedia.org/wiki/File:Carina_Nebula_in_Hubble_Palette_Rasa_8_ORIGINAL_unsharpened.jpg",
          "license": "CC0",
          "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/"
    },
  },
  {
    id: "stillwater-dawn",
    title: "Stillwater Dawn",
    styleId: "mountain-lake",
    alt: "Moonlit mountain lake with mirrored reflections and a dark forest ridge",
    license: "verified",
    source: {
          "title": "Mountain Lake at Night",
          "author": "cweyant",
          "pageUrl": "https://commons.wikimedia.org/wiki/File:Mountain_Lake_at_Night_(30608832416).jpg",
          "license": "CC0",
          "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/"
    },
  },
  {
    id: "abyssal-bloom",
    title: "Abyssal Bloom",
    styleId: "deep-ocean",
    alt: "Glowing orange lion's mane jellyfish drifting in deep blue water",
    license: "verified",
    source: {
          "title": "Lion's mane jellyfish in Gullmarn fjord at Sämstad 3",
          "author": "W.carter",
          "pageUrl": "https://commons.wikimedia.org/wiki/File:Lion%27s_mane_jellyfish_in_Gullmarn_fjord_at_S%C3%A4mstad_3.jpg",
          "license": "CC0",
          "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/"
    },
  },
  {
    id: "aurora-veil",
    title: "Aurora Veil",
    styleId: "aurora-nights",
    alt: "Green and pink aurora over a snowy mountain and calm fjord",
    license: "verified",
    source: {
          "title": "Lofoten, Norway (Unsplash)",
          "author": "Johannes Groll",
          "pageUrl": "https://commons.wikimedia.org/wiki/File:Lofoten,_Norway_(Unsplash).jpg",
          "license": "CC0",
          "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/"
    },
  },
  {
    id: "quiet-geometry",
    title: "Quiet Geometry",
    styleId: "architecture-minimal",
    alt: "Minimal white interior with a black lamp, glass desk and architecture books",
    license: "verified",
    source: {
          "title": "Minimalist office decor at 1540 7th St (Unsplash)",
          "author": "Breather",
          "pageUrl": "https://commons.wikimedia.org/wiki/File:Minimalist_office_decor_at_1540_7th_St_(Unsplash).jpg",
          "license": "CC0",
          "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/"
    },
  },
  {
    id: "dewline",
    title: "Dewline",
    styleId: "macro-nature",
    alt: "Macro photograph of dew drops beading along a bright green leaf",
    license: "verified",
    source: {
          "title": "Dew on a thin leaf in macro (Unsplash)",
          "author": "Jono Hislop",
          "pageUrl": "https://commons.wikimedia.org/wiki/File:Dew_on_a_thin_leaf_in_macro_(Unsplash).jpg",
          "license": "CC0",
          "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/"
    },
  },
  {
    id: "poppy-field",
    title: "Poppy Field",
    styleId: "photography",
    alt: "Close-up of red poppies and white wildflowers in a summer meadow",
    imageOverride: "/images/wallpapers/poppy-field.jpg",
    license: "verified",
    source: {
          "title": "Poppy field, Oberauroff, detail",
          "author": "Gerda Arendt",
          "pageUrl": "https://commons.wikimedia.org/wiki/File:Poppy_field,_Oberauroff,_detail.jpg",
          "license": "CC0",
          "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/"
    },
  },
  {
    id: "soft-horizon",
    title: "Soft Horizon",
    styleId: "soft-gradient",
    alt: "Soft violet and amber gradient horizon with a gentle glow",
    license: "self-authored",
  },
  {
    id: "nebula-drift",
    title: "Nebula Drift",
    styleId: "starry-galaxy",
    imageOverride: "/images/wallpapers/nebula-drift.jpg",
    alt: "Wide field of blue and emerald nebula clouds and stars in deep space",
    license: "verified",
    source: {
          "title": "Carina Nebula in Hubble Palette",
          "author": "Dylan O'Donnell",
          "pageUrl": "https://commons.wikimedia.org/wiki/File:Carina_Nebula_in_Hubble_Palette_Rasa_8_ORIGINAL_unsharpened.jpg",
          "license": "CC0",
          "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/"
    },
  },
  {
    id: "stillwater-night",
    title: "Stillwater Night",
    styleId: "mountain-lake",
    imageOverride: "/images/wallpapers/stillwater-night.jpg",
    alt: "Moonlit lake and forest silhouette under a deep blue night sky",
    license: "verified",
    source: {
          "title": "Mountain Lake at Night",
          "author": "cweyant",
          "pageUrl": "https://commons.wikimedia.org/wiki/File:Mountain_Lake_at_Night_(30557164961).jpg",
          "license": "CC0",
          "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/"
    },
  },
  {
    id: "hong-kong-rain",
    title: "Neon District",
    styleId: "cyberpunk",
    imageOverride: "/images/wallpapers/hong-kong-rain.jpg",
    alt: "Rainy Hong Kong street glowing with red, green and blue neon signs",
    license: "verified",
    source: {
          "title": "Hong Kong in the night",
          "author": "Wilfredor",
          "pageUrl": "https://commons.wikimedia.org/wiki/File:Hong_Kong_in_the_night.jpg",
          "license": "CC0",
          "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/"
    },
  },
  {
    id: "forest-rays",
    title: "Forest Cathedral",
    styleId: "nature",
    imageOverride: "/images/wallpapers/forest-rays.jpg",
    alt: "Sun rays breaking through tall trees and morning mist",
    license: "verified",
    source: {
          "title": "Sunrise breaking into the forest (Unsplash)",
          "author": "Kristine Weilert",
          "pageUrl": "https://commons.wikimedia.org/wiki/File:Sunrise_breaking_into_the_forest_(Unsplash).jpg",
          "license": "CC0",
          "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/"
    },
  },
  {
    id: "quiet-bridge",
    title: "Quiet Bridge",
    styleId: "architecture-minimal",
    imageOverride: "/images/wallpapers/quiet-bridge.jpg",
    alt: "Illuminated pedestrian bridge reflected in dark water at night",
    license: "verified",
    source: {
          "title": "Queens Bridge, Melbourne",
          "author": "Bernard Spragg. NZ",
          "pageUrl": "https://commons.wikimedia.org/wiki/File:Queens_Bridge._Melbourne.Aust._(21793578980).jpg",
          "license": "CC0",
          "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/"
    },
  },
  {
    id: "jellyfish-deep",
    title: "Jellyfish Deep",
    styleId: "deep-ocean",
    imageOverride: "/images/wallpapers/jellyfish-deep.jpg",
    alt: "Lion's mane jellyfish trailing long tentacles in dark water",
    license: "verified",
    source: {
          "title": "Lion's mane jellyfish in Gullmarn fjord at Sämstad 8",
          "author": "W.carter",
          "pageUrl": "https://commons.wikimedia.org/wiki/File:Lion%27s_mane_jellyfish_in_Gullmarn_fjord_at_S%C3%A4mstad_8.jpg",
          "license": "CC0",
          "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/"
    },
  },
  {
    id: "sunset-platform",
    title: "Sunset Platform",
    styleId: "cinematic",
    imageOverride: "/images/wallpapers/sunset-platform.jpg",
    alt: "Empty railway platforms under a glowing orange sunset",
    license: "verified",
    source: {
          "title": "Sunset Bruges station",
          "author": "Antonio Borrillo",
          "pageUrl": "https://commons.wikimedia.org/wiki/File:Sunset_Bruges_station.JPG",
          "license": "CC0",
          "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/"
    },
  },
  {
    id: "aurora-veil-wide",
    title: "Aurora Veil Wide",
    styleId: "aurora-nights",
    imageOverride: "/images/wallpapers/aurora-veil.jpg",
    alt: "Green and purple aurora above a dark pine forest",
    license: "verified",
    source: {
          "title": "Polar lights over dark trees (Unsplash)",
          "author": "Vincent Guth",
          "pageUrl": "https://commons.wikimedia.org/wiki/File:Polar_lights_over_dark_trees_(Unsplash).jpg",
          "license": "CC0",
          "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/"
    },
  },
  {
    id: "light-ribbons-wide",
    title: "Light Ribbons",
    styleId: "abstract-light",
    imageOverride: "/images/wallpapers/light-ribbons-wide.jpg",
    alt: "Abstract ribbons of violet, cyan and amber light on a dark field",
    license: "self-authored",
  },

  {
    id: "mecha-girl-neon-city",
    title: "Mecha Girl: Neon Skyline",
    styleId: "mecha",
    imageOverride: "/images/wallpapers/mecha-girl-neon-city.jpg",
    alt: "Original anime mecha girl on a rooftop above a neon megacity skyline",
    license: "self-authored",
  },
  {
    id: "tokyo-neon-rain-night",
    title: "Tokyo Rain: Neon Night",
    styleId: "cyberpunk",
    imageOverride: "/images/wallpapers/tokyo-neon-rain-night.jpg",
    alt: "Rainy futuristic street reflecting blue and purple neon",
    license: "self-authored",
  },
  {
    id: "starship-ring-planet",
    title: "Voyage Past the Ring",
    styleId: "sci-fi",
    imageOverride: "/images/wallpapers/starship-ring-planet.jpg",
    alt: "Starship crossing a giant ringed planet in deep space",
    license: "self-authored",
  },
  {
    id: "gothic-castle-moonlight",
    title: "Moonlit Citadel",
    styleId: "gothic-horror",
    imageOverride: "/images/wallpapers/gothic-castle-moonlight.jpg",
    alt: "Gothic castle on a cliff under a full moon with drifting fog",
    license: "self-authored",
  },
  {
    id: "sakura-tram-station",
    title: "Petals at the Last Stop",
    styleId: "cozy-anime",
    imageOverride: "/images/wallpapers/sakura-tram-station.jpg",
    alt: "Anime tram station at dusk with drifting cherry blossoms",
    license: "self-authored",
  },
  {
    id: "highway-sunset-classic-car",
    title: "Golden Hour Run",
    styleId: "cinematic",
    imageOverride: "/images/wallpapers/highway-sunset-classic-car.jpg",
    alt: "Classic car driving into a huge desert sunset on an open highway",
    license: "self-authored",
  },
  {
    id: "dreamcore-floating-room",
    title: "Room Above the Clouds",
    styleId: "dreamcore",
    imageOverride: "/images/wallpapers/dreamcore-floating-room.jpg",
    alt: "A furnished room floating on an island above an endless cloud sea",
    license: "self-authored",
  },
  {
    id: "synthwave-car-sunset",
    title: "Grid Sunset",
    styleId: "vaporwave",
    imageOverride: "/images/wallpapers/synthwave-car-sunset.jpg",
    alt: "Retro sports car on a neon grid road toward a striped sunset",
    license: "self-authored",
  },
  {
    id: "dragon-sky-citadel",
    title: "Ember Dragon's Flight",
    styleId: "dark-fantasy",
    imageOverride: "/images/wallpapers/dragon-sky-citadel.jpg",
    alt: "Ember-winged dragon circling a floating citadel above storm clouds",
    license: "self-authored",
  },
  {
    id: "pixel-rainy-city",
    title: "8-Bit Downpour",
    styleId: "pixel-art",
    imageOverride: "/images/wallpapers/pixel-rainy-city.jpg",
    alt: "Pixel-art rainy neon intersection with reflective pavement",
    license: "self-authored",
  },
  {
    id: "abandoned-manor-dread",
    title: "The Silent Manor",
    styleId: "supernatural-horror",
    imageOverride: "/images/wallpapers/abandoned-manor-dread.jpg",
    alt: "Abandoned Victorian manor at dusk with mist and a faint candlelit window",
    license: "self-authored",
  },
  {
    id: "hypercar-scifi-city",
    title: "Lightline Runner",
    styleId: "sci-fi",
    imageOverride: "/images/wallpapers/hypercar-scifi-city.jpg",
    alt: "Futuristic hypercar with glowing light lines speeding through a sci-fi city",
    license: "self-authored",
  },
  {
    id: "mystic-girl-night-sky",
    title: "Stargazer",
    styleId: "anime",
    imageOverride: "/images/wallpapers/mystic-girl-night-sky.jpg",
    alt: "Anime girl gazing up at a towering starry night sky with a faint aurora",
    license: "self-authored",
  },
  {
    id: "black-hole-voyage",
    title: "Event Horizon",
    styleId: "sci-fi",
    imageOverride: "/images/wallpapers/black-hole-voyage.jpg",
    alt: "A tiny vessel beside a black hole's glowing accretion disk",
    license: "self-authored",
  },
  {
    id: "neon-motorcycle-night",
    title: "Wet Apex",
    styleId: "cyberpunk",
    imageOverride: "/images/wallpapers/neon-motorcycle-night.jpg",
    alt: "Neon-accented motorcycle leaning through a wet downtown corner",
    license: "self-authored",
  },
  {
    id: "skydeck-future-city",
    title: "Blue Hour Deck",
    styleId: "cinematic",
    imageOverride: "/images/wallpapers/skydeck-future-city.jpg",
    alt: "Visitor on a glass skydeck above a futuristic megacity at blue hour",
    license: "self-authored",
  },
  {
    id: "samurai-shrine-rain",
    title: "Torii in the Rain",
    styleId: "ukiyo-e-anime",
    imageOverride: "/images/wallpapers/samurai-shrine-rain.jpg",
    alt: "Samurai before a red torii gate path in heavy rain with glowing lanterns",
    license: "self-authored",
  },
  {
    id: "starlit-glowing-ocean",
    title: "Between Two Skies",
    styleId: "dreamcore",
    imageOverride: "/images/wallpapers/starlit-glowing-ocean.jpg",
    alt: "A small boat between a starlit sky and a bioluminescent ocean",
    license: "self-authored",
  },
  {
    id: "clay-toon-cozy-world",
    title: "Little Floating Village",
    styleId: "clay-3d",
    imageOverride: "/images/wallpapers/clay-toon-cozy-world.jpg",
    alt: "Cute 3D clay houses with glowing windows on floating grass islands",
    license: "self-authored",
  },
  {
    id: "amoled-violet-halo",
    title: "Pure Glow",
    styleId: "dark",
    imageOverride: "/images/wallpapers/amoled-violet-halo.jpg",
    alt: "Single glowing violet halo ring on a pure black AMOLED background",
    license: "self-authored",
  },
  {
    id: "deep-sea-glow-cosmos",
    title: "Abyssal Constellation",
    styleId: "dreamcore",
    imageOverride: "/images/wallpapers/deep-sea-glow-cosmos.jpg",
    alt: "Bioluminescent deep-sea creatures drifting like a galaxy",
    license: "self-authored",
  },
  {
    id: "anime-bedroom-cityscape",
    title: "Lo-Fi Night In",
    styleId: "cozy-anime",
    imageOverride: "/images/wallpapers/anime-bedroom-cityscape.jpg",
    alt: "Cozy anime bedroom with a warm lamp and a glowing city nightscape outside",
    license: "self-authored",
  },
  {
    id: "retro-motel-alien-sky",
    title: "Vacancy Beyond",
    styleId: "vaporwave",
    imageOverride: "/images/wallpapers/retro-motel-alien-sky.jpg",
    alt: "Retro desert motel with a neon sign under an alien sky with two moons",
    license: "self-authored",
  },
  {
    id: "ukiyo-anime-fusion",
    title: "The Great Modern Wave",
    styleId: "ukiyo-e-anime",
    imageOverride: "/images/wallpapers/ukiyo-anime-fusion.jpg",
    alt: "Ukiyo-e woodblock wave fused with modern anime and a distant skyline",
    license: "self-authored",
  },
  {
    id: "b2-mecha-battleline",
    title: "Mecha Battleline",
    styleId: "mecha",
    imageOverride: "/images/wallpapers/b2-mecha-battleline.jpg",
    alt: "Original mecha squad advancing through a ruined future boulevard at dawn",
    license: "self-authored",
  },
  {
    id: "b2-cyber-nightmarket",
    title: "Night Market Canal",
    styleId: "cyberpunk",
    imageOverride: "/images/wallpapers/b2-cyber-nightmarket.jpg",
    alt: "Cyberpunk night market with lanterns reflecting in a black canal",
    license: "self-authored",
  },
  {
    id: "b2-interstellar-gate",
    title: "The Jump Gate",
    styleId: "sci-fi",
    imageOverride: "/images/wallpapers/b2-interstellar-gate.jpg",
    alt: "Titanic jump-gate opening a swirling portal above an exploration fleet",
    license: "self-authored",
  },
  {
    id: "b2-dark-citadel-throne",
    title: "Throne of Embers",
    styleId: "dark-fantasy",
    imageOverride: "/images/wallpapers/b2-dark-citadel-throne.jpg",
    alt: "Dark citadel throne hall with moonlight shafts and drifting embers",
    license: "self-authored",
  },
  {
    id: "b2-jp-aesthetic-alley",
    title: "Lantern Lane",
    styleId: "ukiyo-e-anime",
    imageOverride: "/images/wallpapers/b2-jp-aesthetic-alley.jpg",
    alt: "Japanese alley with paper lanterns and a Mount Fuji sunset",
    license: "self-authored",
  },
  {
    id: "b2-vaporwave-mall",
    title: "Flooded Arcade",
    styleId: "vaporwave",
    imageOverride: "/images/wallpapers/b2-vaporwave-mall.jpg",
    alt: "Abandoned retro mall flooded with water under pink-cyan neon",
    license: "self-authored",
  },
  {
    id: "b2-dreamcore-playground",
    title: "Playground in the Sky",
    styleId: "dreamcore",
    imageOverride: "/images/wallpapers/b2-dreamcore-playground.jpg",
    alt: "Impossible playground standing on clouds under three soft suns",
    license: "self-authored",
  },
  {
    id: "b2-gothic-cathedral",
    title: "Midnight Cathedral",
    styleId: "gothic-horror",
    imageOverride: "/images/wallpapers/b2-gothic-cathedral.jpg",
    alt: "Gothic cathedral interior with glowing stained glass at midnight",
    license: "self-authored",
  },
  {
    id: "b2-roadmovie-dusk",
    title: "Dusk Convertible",
    styleId: "cinematic",
    imageOverride: "/images/wallpapers/b2-roadmovie-dusk.jpg",
    alt: "Vintage convertible on a west-coast highway at dusk",
    license: "self-authored",
  },
  {
    id: "b2-samurai-standoff",
    title: "Storm Ronin",
    styleId: "ukiyo-e-anime",
    imageOverride: "/images/wallpapers/b2-samurai-standoff.jpg",
    alt: "Original samurai standing in a bamboo grove during a lightning storm",
    license: "self-authored",
  },
  {
    id: "b2-pixel-arcade-world",
    title: "Pixel Skylands",
    styleId: "pixel-art",
    imageOverride: "/images/wallpapers/b2-pixel-arcade-world.jpg",
    alt: "Pixel-art floating islands connected by neon bridges",
    license: "self-authored",
  },
  {
    id: "b2-race-future-circuit",
    title: "Antigrav Circuit",
    styleId: "sci-fi",
    imageOverride: "/images/wallpapers/b2-race-future-circuit.jpg",
    alt: "Anti-gravity race cars charging through a neon circuit tunnel",
    license: "self-authored",
  },
  {
    id: "b2-galaxy-river-mountain",
    title: "Star River",
    styleId: "sci-fi",
    imageOverride: "/images/wallpapers/b2-galaxy-river-mountain.jpg",
    alt: "The Milky Way pouring between mountain ridges over a mirrored lake",
    license: "self-authored",
  },
  {
    id: "b2-magic-forest-spirits",
    title: "Spore Spirits",
    styleId: "dreamcore",
    imageOverride: "/images/wallpapers/b2-magic-forest-spirits.jpg",
    alt: "Glowing spore-spirits floating between colossal mossy trunks",
    license: "self-authored",
  },
  {
    id: "b2-amoled-obsidian-wave",
    title: "Obsidian Wave",
    styleId: "dark",
    imageOverride: "/images/wallpapers/b2-amoled-obsidian-wave.jpg",
    alt: "A sweep of violet-to-blue light across a near-black obsidian field",
    license: "self-authored",
  },
  {
    id: "b2-anime-festival-night",
    title: "Festival Lights",
    styleId: "cozy-anime",
    imageOverride: "/images/wallpapers/b2-anime-festival-night.jpg",
    alt: "Anime festival street with yukata crowds and fireworks",
    license: "self-authored",
  },
  {
    id: "b2-mech-pilot-gaze",
    title: "Pilot and Titan",
    styleId: "mecha",
    imageOverride: "/images/wallpapers/b2-mech-pilot-gaze.jpg",
    alt: "Original mecha pilot before her towering mechanical partner",
    license: "self-authored",
  },
  {
    id: "b2-cyber-alley-cat",
    title: "Neon Alley Cat",
    styleId: "cyberpunk",
    imageOverride: "/images/wallpapers/b2-cyber-alley-cat.jpg",
    alt: "Robotic cat on a crate in a flickering neon alley",
    license: "self-authored",
  },
  {
    id: "b2-lofi-rain-window",
    title: "Rainy Day Lo-Fi",
    styleId: "cozy-anime",
    imageOverride: "/images/wallpapers/b2-lofi-rain-window.jpg",
    alt: "Rain on a large window with a steaming mug and a sleeping cat",
    license: "self-authored",
  },
  {
    id: "b2-galaxy-cliff-temple",
    title: "Cliffside Temple",
    styleId: "sci-fi",
    imageOverride: "/images/wallpapers/b2-galaxy-cliff-temple.jpg",
    alt: "A tiny temple on a cliff beneath a river of stars",
    license: "self-authored",
  },
  {
    id: "b2-magic-forest-well",
    title: "The Glowing Well",
    styleId: "dreamcore",
    imageOverride: "/images/wallpapers/b2-magic-forest-well.jpg",
    alt: "Ancient glowing well in an enchanted forest clearing",
    license: "self-authored",
  },
  {
    id: "b2-vaporwave-bust",
    title: "Neon Visor",
    styleId: "vaporwave",
    imageOverride: "/images/wallpapers/b2-vaporwave-bust.jpg",
    alt: "Classical plaster bust with a chrome visor in a vaporwave room",
    license: "self-authored",
  },
  {
    id: "b2-dreamcore-doorfield",
    title: "Field of Doors",
    styleId: "dreamcore",
    imageOverride: "/images/wallpapers/b2-dreamcore-doorfield.jpg",
    alt: "Standing doors in a cloud meadow opening onto different skies",
    license: "self-authored",
  },
  {
    id: "b2-magic-forest-clearing",
    title: "Mushroom Circle",
    styleId: "dreamcore",
    imageOverride: "/images/wallpapers/b2-magic-forest-clearing.jpg",
    alt: "Glowing mushroom circle around an old stone bench at twilight",
    license: "self-authored",
  },
  {
    // User-uploaded AI-generated wallpaper — published 2026-11-14 by explicit
    // owner directive (registry wallpaper.color-burst-puppy: provider terms
    // unverified, owner release recorded in the rights-admin audit log).
    id: "color-burst-puppy",
    title: "Color Burst Puppy",
    styleId: "oil-painting",
    alt: "A cheerful fluffy white puppy jumping forward against vibrant blue, orange, pink and yellow brushstrokes",
    imageOverride: "/images/wallpapers/color-burst-puppy.jpg",
    license: "self-authored",
  },
  {
    // User-uploaded AI-generated wallpaper — published 2026-11-14 by owner
    // directive (registry wallpaper.sunshine-puppy-portrait).
    id: "sunshine-puppy-portrait",
    title: "Sunshine Puppy Portrait",
    styleId: "oil-painting",
    alt: "A fluffy white puppy portrait with bright eyes and a playful expression, surrounded by golden yellow, pink and turquoise brushstrokes",
    imageOverride: "/images/wallpapers/sunshine-puppy-portrait.jpg",
    license: "self-authored",
  },
  {
    // User-provided AI-generated wallpaper — published 2026-11-15 by owner
    // directive (registry wallpaper.sunny-headphones-smile; provider terms
    // unverified — owner release recorded in licenseEvidence).
    id: "sunny-headphones-smile",
    title: "Sunny Headphones Smile",
    styleId: "shoujo",
    alt: "A laughing girl in yellow headphones and hoodie, with round blue and golden sunglasses, drawn in energetic black ink strokes.",
    imageOverride: "/images/wallpapers/sunny-headphones-smile.jpg",
    license: "self-authored",
  },
  {
    // User-provided AI-generated wallpaper — published 2026-11-15 by owner
    // directive (registry wallpaper.seaside-daydream-boy).
    id: "seaside-daydream-boy",
    title: "Seaside Daydream Boy",
    styleId: "cozy-anime",
    alt: "A boy with an orange backpack sits on a grassy seaside cliff beneath towering white clouds, with gulls and a lighthouse nearby.",
    imageOverride: "/images/wallpapers/seaside-daydream-boy.jpg",
    license: "self-authored",
  },
  {
    // User-provided AI-generated wallpaper — published 2026-11-15 by owner
    // directive (registry wallpaper.adventure-goggles-cat).
    id: "adventure-goggles-cat",
    title: "Adventure Goggles Cat",
    styleId: "manga",
    alt: "A fluffy tabby cat tilts its head upward wearing blue-lensed aviator goggles and a bright red scarf, rendered with lively ink lines.",
    imageOverride: "/images/wallpapers/adventure-goggles-cat.jpg",
    license: "self-authored",
  },
  {
    // "Paper Sunshine Dance" batch (2026-11-15 user-provided AI uploads,
    // package wallhaze-paper-sunshine-3-wallpapers.json) — published
    // 2026-11-15 by owner directive (registry incoming.wallpaper.*
    // records: user-ai-generated, ChatGPT per source-file metadata,
    // owner release recorded in licenseEvidence). Original PNGs are the
    // download assets, byte-identical to the reviewed uploads.
    id: "spinning-into-sunshine",
    title: "Spinning Into Sunshine",
    styleId: "anime",
    alt: "Smiling anime girl with short brown hair twirls in a flowing blue skirt and white T-shirt, carrying a colorful crossbody bag on cream sketchbook paper",
    imageOverride: "/images/wallpapers/spinning-into-sunshine.png",
    license: "self-authored",
  },
  {
    // Desktop wide-format companion piece: the left-side negative space is
    // intentional composition for desktop icons — never auto-cropped.
    id: "room-for-a-happy-dance",
    title: "Room for a Happy Dance",
    styleId: "anime",
    alt: "A smiling anime girl dancing on the right side of a wide cream sketchbook canvas, with a blue skirt, colorful satchel and generous blank space on the left",
    imageOverride: "/images/wallpapers/room-for-a-happy-dance.png",
    license: "self-authored",
  },
  {
    id: "one-bright-step",
    title: "One Bright Step",
    styleId: "anime",
    alt: "A cheerful short-haired anime girl steps forward in a white T-shirt, flowing blue skirt and sneakers, with a colorful crossbody bag on cream paper",
    imageOverride: "/images/wallpapers/one-bright-step.png",
    license: "self-authored",
  },
  {"id":"alpine-lake-sunrise-h759cb58638","title":"Alpine Lake at Sunrise","styleId":"nature","alt":"Snow-covered mountain peaks at sunrise above a turquoise lake, pine forest, low mist and wildflowers.","imageOverride":"/images/wallpapers/alpine-lake-sunrise-h759cb58638.png","license":"self-authored"},
  {"id":"amber-coupe-salt-flats-h477bd60d0f","title":"Amber on the Salt Flats","styleId":"cinematic","alt":"An orange concept coupe with a dark glass roof casts a long shadow across cracked salt beside curved tire tracks.","imageOverride":"/images/wallpapers/amber-coupe-salt-flats-h477bd60d0f.png","license":"self-authored"},
  {"id":"amber-ridge-caravan-h46b8f3d8e0","title":"Three Camels on an Amber Ridge","styleId":"nature","alt":"Three camels walk in single file along an orange dune, casting long shadows across the rippled sand.","imageOverride":"/images/wallpapers/amber-ridge-caravan-h46b8f3d8e0.png","license":"self-authored"},
  {"id":"christmas-velvet-bow-h20142c57de","title":"Red Velvet Bow and Brass Bell","styleId":"minimalist","alt":"A red velvet bow holds a brass bell, a green sprig and three berries against a deep red surface.","imageOverride":"/images/wallpapers/christmas-velvet-bow-h20142c57de.png","license":"self-authored"},
  {"id":"cloud-whale-wildflower-field-h2ff926ec7d","title":"A Whale Made of Clouds","styleId":"dreamcore","alt":"A white cloud shaped like a whale floats above a red bench on a grassy hill covered in daisies.","imageOverride":"/images/wallpapers/cloud-whale-wildflower-field-h2ff926ec7d.png","license":"self-authored"},
  {"id":"crimson-coupe-coastal-pass-ha2d16f8d95","title":"Crimson Coupe on a Misty Coast","styleId":"cinematic","alt":"A deep red sports coupe in side view stands above breaking waves and foggy cliffs.","imageOverride":"/images/wallpapers/crimson-coupe-coastal-pass-ha2d16f8d95.png","license":"self-authored"},
  {"id":"emerald-fastback-light-hf504e03c1e","title":"Emerald Fastback in a Shaft of Light","styleId":"cinematic","alt":"A dark green fastback coupe seen from the rear quarter reflects a diagonal beam of light on its chrome trim.","imageOverride":"/images/wallpapers/emerald-fastback-light-hf504e03c1e.png","license":"self-authored"},
  {"id":"fox-christmas-snow-globe-hef5714072e","title":"A Fox Asleep in a Snow Globe","styleId":"3d-art","alt":"A curled orange fox sleeps under a tiny lit fir inside a glass globe on a wooden base.","imageOverride":"/images/wallpapers/fox-christmas-snow-globe-hef5714072e.png","license":"self-authored"},
  {"id":"ginger-cat-koi-garden-hb5cdeeae5d","title":"Ginger Cat by the Koi Pond","styleId":"anime","alt":"An orange tabby sits on sunlit wooden steps watching two red-and-white koi in a turquoise pond.","imageOverride":"/images/wallpapers/ginger-cat-koi-garden-hb5cdeeae5d.png","license":"self-authored"},
  {"id":"glacier-blue-rally-h1741db6505","title":"Ice Blue Rally Car in a Snow Drift","styleId":"cinematic","alt":"A pale blue rally car turns through flying snow with amber headlights and two round driving lights on.","imageOverride":"/images/wallpapers/glacier-blue-rally-h1741db6505.png","license":"self-authored"},
  {"id":"greenhouse-flower-keeper-h8779edbf90","title":"The Little Greenhouse Gardener","styleId":"anime","alt":"A small robot with a sprout on its head pours water from a yellow can onto pink flowers in a sunny greenhouse.","imageOverride":"/images/wallpapers/greenhouse-flower-keeper-h8779edbf90.png","license":"self-authored"},
  {"id":"jellyfish-midnight-corridor-h0eae9db78c","title":"A Jellyfish in the Midnight Hall","styleId":"dreamcore","alt":"A glowing pink jellyfish floats in a violet hallway above a thin layer of water that mirrors its tentacles.","imageOverride":"/images/wallpapers/jellyfish-midnight-corridor-h0eae9db78c.png","license":"self-authored"},
  {"id":"lantern-lane-christmas-tree-h8b4f7feae8","title":"A Christmas Tree in the Snowy Village","styleId":"cinematic","alt":"A star shines above a lit fir between timber houses, with a sled beside a lantern in the snow.","imageOverride":"/images/wallpapers/lantern-lane-christmas-tree-h8b4f7feae8.png","license":"self-authored"},
  {"id":"maple-bridge-traveler-hbe5d37e05c","title":"A Parasol on the Maple Bridge","styleId":"anime","alt":"A traveler in a teal coat carries a paper parasol across a red bridge above a green stream and rocks.","imageOverride":"/images/wallpapers/maple-bridge-traveler-hbe5d37e05c.png","license":"self-authored"},
  {"id":"misty-forest-waterfall-hd06d016d71","title":"First Light at the Falls","styleId":"nature","alt":"Sunbeams pass through misty trees beside a tiered waterfall flowing over dark rock into an emerald pool.","imageOverride":"/images/wallpapers/misty-forest-waterfall-hd06d016d71.png","license":"self-authored"},
  {"id":"paper-snowman-cardinal-h8e6543b57a","title":"The Snowman and the Red Cardinal","styleId":"3d-art","alt":"A red cardinal perches on the twig arm of a paper snowman wearing a red scarf and pom-pom hat.","imageOverride":"/images/wallpapers/paper-snowman-cardinal-h8e6543b57a.png","license":"self-authored"},
  {"id":"pastel-stairs-cloud-h7123439929","title":"One Cloud Up","styleId":"dreamcore","alt":"A pale pink staircase rises from bright green hills into a lone white cloud beneath a clear blue sky.","imageOverride":"/images/wallpapers/pastel-stairs-cloud-h7123439929.png","license":"self-authored"},
  {"id":"sakura-neon-rain-sports-car-hd2e775d370","title":"Sakura Neon Rain Sports Car","styleId":"cinematic","alt":"Dark sports coupe on a rain-soaked street with cherry blossoms, lanterns and a distant pagoda.","imageOverride":"/images/wallpapers/sakura-neon-rain-sports-car-hd2e775d370.png","license":"self-authored"},
  {"id":"sea-train-sunset-hc61a365094","title":"Last Train by the Sea","styleId":"anime","alt":"A teal train follows a coastal curve beneath sunlit pink clouds, with orange flowers beside the path.","imageOverride":"/images/wallpapers/sea-train-sunset-hc61a365094.png","license":"self-authored"},
  {"id":"sea-turtle-light-shafts-hf719045b83","title":"Sea Turtle in Sunlit Blue Water","styleId":"nature","alt":"A sea turtle with an olive and gold shell glides to the left under shafts of sunlight above a distant reef.","imageOverride":"/images/wallpapers/sea-turtle-light-shafts-hf719045b83.png","license":"self-authored"},
  {"id":"shooting-star-observatory-heaca8cc45a","title":"A Shooting Star Above the Observatory","styleId":"anime","alt":"A woman wearing a red scarf watches a shooting star from a grassy ridge beside a domed observatory.","imageOverride":"/images/wallpapers/shooting-star-observatory-heaca8cc45a.png","license":"self-authored"},
  {"id":"sunlit-arches-pool-h18a8f542b4","title":"Sunlit Pool Beneath Golden Arches","styleId":"dreamcore","alt":"An orange swim ring floats on clear turquoise water below yellow arches, with a white cloud framed at the far end.","imageOverride":"/images/wallpapers/sunlit-arches-pool-h18a8f542b4.png","license":"self-authored"},
] satisfies readonly PresetWallpaperSeed[];

export const PRESET_WALLPAPERS: PresetWallpaper[] = SEEDS.map(resolveWallpaper);

/**
 * The only list the public gallery may render: every entry is both flagged
 * for public display and backed by a resolvable cleared image. review-pending
 * entries stay in PRESET_WALLPAPERS for the audit trail/detail pages but are
 * invisible to the gallery, filters, counts, search and related picks.
 */
export const PUBLIC_WALLPAPERS: PresetWallpaper[] = PRESET_WALLPAPERS.filter(
  (wallpaper) => wallpaper.canPubliclyDisplay && wallpaper.image !== null
);

/* ---- Lookup helpers (single source for list + detail pages) ---- */

/** Map of style id → style family, shared by the list filters and related picks. */
const STYLE_CATEGORY_OF = new Map<StyleId, StyleCategory>(
  WALLPAPER_STYLES.flatMap((style) =>
    style.category ? [[style.id, style.category] as [StyleId, StyleCategory]] : []
  )
);

/** Style family of a style id, or null for uncategorized styles. */
export function styleCategoryOf(styleId: StyleId): StyleCategory | null {
  return STYLE_CATEGORY_OF.get(styleId) ?? null;
}

/** Only cleared/self-authored assets may be downloaded from the public UI. */
export function isDownloadAllowed(license: WallpaperLicenseStatus): boolean {
  return license !== "review-pending";
}

/** Detail-page lookup: stable slug === preset id. */
export function getWallpaperBySlug(
  slug: string
): PresetWallpaper | undefined {
  return PRESET_WALLPAPERS.find((wallpaper) => wallpaper.id === slug);
}

/**
 * Related wallpapers for the detail page: same style family first (excluding
 * the current one), capped at `limit`. No fake "similarity score" — the
 * relation is exactly "shares a category".
 */
export function getRelatedWallpapers(
  slug: string,
  limit = 8
): PresetWallpaper[] {
  const current = getWallpaperBySlug(slug);
  if (!current) return [];
  const category = styleCategoryOf(current.styleId);
  if (!category) return [];
  const score = (item: PresetWallpaper) =>
    Number(item.styleId === current.styleId) * 2 +
    Number(item.nativeDevices[0] === current.nativeDevices[0]);
  // Related picks come from the public list only — a review-pending preset
  // must never surface as a recommendation card.
  return PUBLIC_WALLPAPERS.filter(
    (wallpaper) =>
      wallpaper.id !== slug &&
      styleCategoryOf(wallpaper.styleId) === category
  ).sort((a, b) => score(b) - score(a)).slice(0, limit);
}

/**
 * Curated homepage selection — explicit IDs (never auto-derived) spanning
 * every style family, hand-picked for visual variety.
 */
/**
 * Curated "Create similar" prompt templates (style continuation, never an
 * exact replica). Keyed by slug; the detail page links to the Studio with
 * this prompt prefilled alongside the wallpaper as the reference image.
 */
/**
 * "Create similar" prompt variants per slug (style continuation, never an
 * exact replica). Three curated directions per artwork; the detail page
 * offers all three and hands the chosen one to the Studio via the
 * studio-restore contract (prompt/style/device/ratio — no reference-image
 * URL: the visitor can attach the wallpaper manually in the Studio).
 */
export interface CreateSimilarVariant {
  /** Package-defined variant key (faithful / remix / minimal / ...). */
  id: string;
  label: string;
  prompt: string;
}

/**
 * Whitelist resolver for the structured "Create similar" Studio handoff.
 * Only a known slug + variant id pair returns its internal template; any
 * other combination returns null, so the Studio can never start a
 * generation from unknown or hand-edited text. The prompt itself stays
 * inside this module — it never travels in the URL and is never rendered
 * into an editable input.
 */
/** Only original, downloadable gallery artwork is eligible for reference editing. */
export function publicGalleryReference(slug: string | null | undefined): PresetWallpaper | null {
  if (!slug) return null;
  const work = PUBLIC_WALLPAPERS.find(w => w.id === slug);
  return work?.canOfferDownload && work.license === "self-authored"
    && work.image?.startsWith("/images/wallpapers/") ? work : null;
}

export const GENERIC_REFERENCE_VARIANT: CreateSimilarVariant = {
  id: "reference",
  label: "Reference-inspired variation",
  prompt: "Create an original wallpaper inspired by the supplied reference artwork. Preserve its overall artistic medium, mood and harmonious color palette while making a distinct new composition. Adapt the layout to the selected device, with comfortable margins and a clean readable focal point. Keep the scene coherent and visually polished, without text, logos, watermarks or device frames.",
};

export function resolveCreateSimilarVariant(
  slug: string | null | undefined,
  variantId: string | null | undefined
): CreateSimilarVariant | null {
  if (!slug || !variantId) return null;
  if (!publicGalleryReference(slug)) return null;
  if (variantId === GENERIC_REFERENCE_VARIANT.id) return GENERIC_REFERENCE_VARIANT;
  return CREATE_SIMILAR_VARIANTS[slug]?.find(variant => variant.id === variantId) ?? null;
}

export const CREATE_SIMILAR_VARIANTS: Record<
  string,
  readonly CreateSimilarVariant[]
> = {
  "sunny-headphones-smile": [
    {
      id: "faithful",
      label: "Bright street-style sketch",
      prompt:
        "Expressive mixed-media ink sketch of a laughing young woman with her head tilted back, oversized round sunglasses with teal and golden reflections, bright yellow hoodie, chunky headphones around her neck, windblown dark hair. Bold irregular black pen lines, colored-pencil shading, tiny orange and cyan paint splashes on warm off-white paper. Low-angle close-up, original character, vertical 9:16 wallpaper, no text or watermark.",
    },
    {
      id: "variation",
      label: "Playful color remix",
      prompt:
        "Original upbeat mixed-media portrait of a laughing young woman with tousled hair, coral-orange jacket, retro turquoise sunglasses, colorful on-ear headphones. Lively scratchy ink contours, rough pencil hatching, broad golden brush patches and small electric-blue splatters on cream sketchbook paper, off-center composition with airy space above. Vertical 9:16 wallpaper, natural face, no text or watermark.",
    },
    {
      id: "minimal",
      label: "Clean poster sketch",
      prompt:
        "Minimal expressive portrait of a smiling young woman wearing large headphones, mirrored cobalt glasses and a bright saffron jacket. Spontaneous black ink loops and fine crosshatching over ivory paper, restrained turquoise and vermilion accent strokes, confident asymmetrical poster composition. Original design, vertical 9:16 phone wallpaper, no text or watermark.",
    },
  ],
  "seaside-daydream-boy": [
    {
      id: "faithful",
      label: "Bright coast and lighthouse",
      prompt:
        "Hand-drawn anime background of a teenage traveler sitting on a grassy seaside bluff with an orange rucksack, gazing at towering sunlit cumulus clouds over a turquoise ocean, a small red-and-white lighthouse on a distant headland, seagulls circling. Fine ink contours with textured watercolor-like strokes, breezy summer palette, airy panoramic 16:9 desktop wallpaper, no text or watermark.",
    },
    {
      id: "variation",
      label: "Golden-hour coastal pause",
      prompt:
        "Wide anime scenic illustration of a young traveler resting on a rocky seaside lookout, canvas backpack beside them, glowing late-afternoon sun on the sea, distant lighthouse and gulls, windblown grass. Gestural hand-drawn ink lines mixed with warm textured paint, nostalgic golden-hour mood, strong airy composition, panoramic 16:9 desktop wallpaper, no text or watermark.",
    },
    {
      id: "minimal",
      label: "Clouds over the ocean",
      prompt:
        "Expansive illustrated summer seascape from a quiet grassy cliff: one small figure seated at the far right with a bright orange backpack, huge sculpted white clouds against saturated cerulean sky, a tiny lighthouse in the distance. Delicate pen outlines and painterly brush texture, large open negative space for desktop icons, widescreen 16:9 wallpaper, no words or watermark.",
    },
  ],
  "adventure-goggles-cat": [
    {
      id: "faithful",
      label: "Cheerful aviator cat",
      prompt:
        "Expressive mixed-media ink illustration of a fluffy tabby cat with its chin tilted proudly upward, vintage aviator goggles with sky-blue lenses on its forehead, a long bright red scarf across its chest. Loose scratchy black pen contours, fine whiskers, energetic orange and cobalt paint flecks on warm ivory sketch paper, close-up upward perspective, original character, vertical 3:4 tablet wallpaper, no text or watermark.",
    },
    {
      id: "variation",
      label: "Orange explorer kitten",
      prompt:
        "Playful sketch of an adventurous ginger kitten wearing brass-rimmed blue goggles and a teal scarf, looking into a gust of wind, unruly fur sketched in bold black ink loops. Warm yellow and red brush accents, sparse electric-blue paint splashes on clean off-white paper, strong character silhouette, spontaneous handmade illustration style, vertical 3:4 tablet wallpaper, no text or watermark.",
    },
    {
      id: "minimal",
      label: "Graphic adventure-cat portrait",
      prompt:
        "Minimal black-ink and colored-pencil portrait of a charming black-and-white cat in oversized blue-lens aviator goggles and a scarlet neckerchief, whimsical upward-looking pose. Textured hatched fur, raw gestural marks, tiny red and golden paint drops, spacious cream background, lively modern poster composition, vertical 3:4 tablet wallpaper, no text or watermark.",
    },
  ],
  "spinning-into-sunshine": [
    {
      id: "faithful",
      label: "Same sketch energy",
      prompt:
        "Joyful anime-inspired sketch on warm ivory paper: a smiling short-haired young woman spins with both arms stretched wide, loose white T-shirt, flowing sky-blue skirt, teal sneakers and a small multicolor satchel, bob hair fluttering. Expressive loose black ink contours, delicate pencil hatching, subtle watercolor washes, tiny yellow, pink and teal confetti dots. Full body visible, airy negative space, vertical 3:4 wallpaper, no text or logos.",
    },
    {
      id: "remix",
      label: "Bright color remix",
      prompt:
        "Cheerful sketchbook anime fashion illustration of a young woman dancing with arms outstretched: soft coral jacket over a cream top, bright turquoise pleated skirt, colorful canvas sneakers, small yellow-and-green shoulder bag, windswept bob hair. Energetic black pen strokes, pale peach watercolor shadows, playful orange, blue and pink ink flecks on warm off-white paper, dynamic asymmetrical pose, vertical 3:4 wallpaper, no text.",
    },
    {
      id: "minimal",
      label: "Airy ink poster",
      prompt:
        "Minimal refined anime sketch on lightly textured cream paper: a happy short-haired young woman in a white oversized top and graceful blue skirt takes a carefree dancing turn, one colorful satchel as a small focal accent. Elegant thin black pen lines, selective soft sky-blue watercolor in the fabric, a few tiny confetti strokes, lots of breathing room around the complete figure, vertical 3:4 wallpaper, no text or borders.",
    },
  ],
  "room-for-a-happy-dance": [
    {
      id: "faithful",
      label: "Desktop negative space",
      prompt:
        "Widescreen anime sketchbook wallpaper on warm ivory paper with a very large clean negative space across the LEFT half for desktop icons. On the right, a joyful short-haired young woman dances lightly in a white T-shirt, sky-blue skirt and small yellow crossbody bag. Spontaneous black ink strokes, soft watercolor fills, tiny color flecks, full figure visible; the blank left area is intentional continuous paper texture, 16:9, no text or logos.",
    },
    {
      id: "remix",
      label: "Wide pastel motion",
      prompt:
        "Wide illustrated desktop wallpaper on textured ivory sketchbook paper with generous open LEFT-side space and a lively dancing girl in the right third: pale mint cardigan, periwinkle skirt, coral-and-gold messenger bag, hair blown sideways. Rough lively pen contours, translucent sky-blue and peach watercolor sweeps that never fill the icon area, bright pastel palette, deliberate asymmetrical 16:9 composition, no text or borders.",
    },
    {
      id: "minimal",
      label: "Calm desktop edition",
      prompt:
        "Minimalist anime line-art desktop wallpaper on one uninterrupted sheet of warm cream paper: keep the LEFT two-thirds as soft blank paper texture with a few faint colored dots, and in the right third a small full-body smiling young woman makes a light dancing step in a white shirt and airy blue skirt. Fine charcoal pen outlines, tiny gold accents, delicate watercolor shadows, 16:9 framing with no added border, no text or signatures.",
    },
  ],
  "one-bright-step": [
    {
      id: "faithful",
      label: "Joyful walking sketch",
      prompt:
        "Vertical anime sketchbook illustration of a happy young woman taking a confident step toward the viewer: friendly face, chestnut bob, loose white T-shirt, flowing cornflower-blue midi skirt, turquoise sneakers, color-block crossbody bag. Lively fine black ink lines with pencil hatching, soft watercolor fills, tiny confetti flecks on warm cream paper, full body with comfortable margins, coherent hands and feet, 9:16 wallpaper, no text or logos.",
    },
    {
      id: "remix",
      label: "Spring breeze remix",
      prompt:
        "Bright hand-drawn anime character sketch of a smiling short-haired girl stepping forward in a spring breeze: pale lavender sweater, soft aqua pleated skirt, white high-top sneakers, compact yellow-and-coral shoulder bag, wind-blown chestnut bob, welcoming open-arm gesture. Spontaneous black pen marks, soft watercolor washes, scattered coral and sky-blue paint dots on ivory paper, full body visible with breathing room, 9:16, no text.",
    },
    {
      id: "minimal",
      label: "Soft notebook sketch",
      prompt:
        "Minimal anime fashion sketch on warm off-white notebook paper: a charming short-haired young woman steps forward smiling in a relaxed white blouse and simple flowing blue skirt, a small color-block satchel and blue sneakers. Thin black fountain-pen lines, restrained pale blue watercolor in the skirt, a few yellow accent dots, ample quiet margins that belong to the paper, coherent hands and eyes, 9:16 phone wallpaper, no text or border.",
    },
  ],

};

const FEATURED_WALLPAPER_IDS: readonly string[] = [
  // 2026-10-31 batch 2 (owner-directed): exactly nine landscape originals for
  // the uniform 16:9 three-column grid — nine themes, no mixed ratios.
  "b2-interstellar-gate",
  "b2-cyber-nightmarket",
  "b2-mecha-battleline",
  "b2-galaxy-river-mountain",
  "b2-jp-aesthetic-alley",
  "b2-magic-forest-spirits",
  "b2-gothic-cathedral",
  "b2-anime-festival-night",
  "b2-roadmovie-dusk",

];

export const FEATURED_WALLPAPERS: PresetWallpaper[] =
  FEATURED_WALLPAPER_IDS.map(
    (id) => PUBLIC_WALLPAPERS.find((wallpaper) => wallpaper.id === id)
  ).filter((wallpaper): wallpaper is PresetWallpaper => wallpaper !== undefined);

/**
 * Homepage "More styles, more inspiration" spotlight — explicit style IDs
 * (never auto-derived) spanning the theme families the band should show:
 * anime characters, aurora, nature close-ups, digital art, minimal
 * architecture, sci-fi, dreamy fantasy and retro futurism.
 *
 * Every referenced style must carry a registry-gated preview image, and no
 * two cards may share an image. The homepage links to collections or gallery filters.
 */
const STYLE_SPOTLIGHT_IDS: readonly StyleId[] = [
  "anime",
  "cyberpunk",
  "sci-fi",
  "dark-fantasy",
  "vaporwave",
  "cozy-anime",
  "cinematic",
  "dreamcore",
  "gothic-horror",
  "pixel-art",
  "ukiyo-e-anime",
  "dark",
];

export interface StyleSpotlightItem {
  style: WallStyle;
  /** Cleared preset wallpaper showcasing this style, when one exists. */
  wallpaper: PresetWallpaper | null;
}

export const STYLE_SPOTLIGHT: StyleSpotlightItem[] = STYLE_SPOTLIGHT_IDS.map(
  (id) => {
    const style = WALLPAPER_STYLES.find((candidate) => candidate.id === id);
    if (!style?.image) {
      throw new Error(
        `[wallpapers] Style spotlight "${id}" has no cleared preview image.`
      );
    }
    // SEEDS order lists portrait presets before wide variants, so find()
    // resolves the portrait detail page matching the 3:4 card. A preset
    // whose art differs from the style preview is NOT attached — the card
    // then links to the Studio preselected with that style instead (the
    // card must never show art other than what it links to).
    const wallpaper =
      PRESET_WALLPAPERS.find(
        (candidate) =>
          candidate.styleId === id &&
          candidate.canPubliclyDisplay &&
          candidate.image === style.image
      ) ?? null;
    return { style, wallpaper };
  }
);

/*
 * Parked prompts (2026-10-14): these six dedicated artworks were removed
 * because the image service returns a shared "generating" placeholder for
 * prompts it has never produced (verified via repeated Cache-Control:
 * no-cache probes over ~1 hour). Restore them once generation is confirmed
 * working again — recheck each URL and compare against placeholder MD5
 * 19A0B822EDB11957055E4588C2159058 (any different hash = real artwork):
 *
 *   moonlit-samurai  (anime)      "anime wallpaper, lone samurai standing on a cliff beneath a giant full moon, violet and blue night tones, dramatic clouds, studio anime illustration, highly detailed"
 *   holo-skyline     (cyberpunk)  "cyberpunk wallpaper, flying vehicles streaming between holographic skyscrapers, purple and cyan light trails, night sky, cinematic digital art, moody atmosphere"
 *   arcane-grove     (fantasy)    "fantasy wallpaper, ancient glowing tree in an enchanted forest clearing, fireflies and magic particles, violet mist, painterly detail, dramatic lighting"
 *   aurora-lake      (nature)     "nature wallpaper, northern lights over a calm mirror lake, deep blue and violet sky, serene landscape photography, natural light, rich color"
 *   soft-dunes       (minimalist) "minimalist wallpaper, smooth flowing sand dunes under soft gradient light, calm pastel violet tones, generous negative space, elegant simplicity"
 *   stairway-tide    (surreal)    "surreal wallpaper, endless staircase rising from a pastel ocean into soft clouds, dreamlike violet and pink palette, imaginative fine art"
 */

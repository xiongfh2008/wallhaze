import type { PresetWallpaper } from "@/lib/wallpapers";

// Editorial search titles are separate from the artwork name, slug and alt text.
// Other languages continue to use their own localized metadata.
const english: Record<string, { title: string; description: string }> = {
  "b2-dreamcore-doorfield": {
    title: "Dreamcore Desktop Wallpaper with Doors in the Clouds",
    description: "Doors in a cloud-filled meadow open onto different skies. Preview this 4:3 dreamcore desktop wallpaper and download the {size} original for free.",
  },
  "b2-dreamcore-playground": {
    title: "Dreamcore Playground in the Clouds – Desktop Wallpaper",
    description: "Explore a playground above the clouds under three suns. Get the {size} dreamcore wallpaper for widescreen desktops without signing up.",
  },
  "b2-magic-forest-clearing": {
    title: "Glowing Mushroom Forest Desktop Wallpaper",
    description: "A ring of glowing mushrooms surrounds a stone bench at twilight. Download this {size} fantasy forest wallpaper for a 4:3 desktop.",
  },
  "b2-magic-forest-spirits": {
    title: "Glowing Forest Spirits Desktop Wallpaper",
    description: "Glowing spirits drift between moss-covered trees. Preview this dreamcore forest scene and download the {size} desktop wallpaper for free.",
  },
  "b2-magic-forest-well": {
    title: "Glowing Well in a Dreamcore Forest – Phone Wallpaper",
    description: "Light rises from a stone well in an enchanted forest. Get the free {size} portrait wallpaper for your phone without creating an account.",
  },
  "deep-sea-glow-cosmos": {
    title: "Deep Sea Dreamcore Galaxy Desktop Wallpaper",
    description: "Deep-sea creatures glow like a galaxy in this surreal ocean scene. Download the free {size} wallpaper for a widescreen desktop.",
  },
  "dreamcore-floating-room": {
    title: "Dreamcore Room above the Clouds – Desktop Wallpaper",
    description: "A furnished room floats on an island above the clouds. Preview the dreamcore scene on your screen and download the original {size} image.",
  },
  "haze-room": {
    title: "Pink Dreamcore Bedroom Phone Wallpaper",
    description: "Pink clouds fill a pastel bedroom in this dreamcore phone wallpaper. Preview the portrait image and download the original {size} file for free.",
  },
  "starlit-glowing-ocean": {
    title: "Dreamcore Ocean under the Stars – Phone Wallpaper",
    description: "A small boat floats between a starry sky and a glowing ocean. Download a free {size} dreamcore wallpaper for your phone. No sign-up required.",
  },
  "b2-lofi-rain-window": {
    title: "Lo-Fi Cat by a Rainy Window – Phone Wallpaper",
    description: "A sleeping cat, a steaming mug and rain on the window set the mood in this lo-fi phone wallpaper. Download the {size} portrait image for free.",
  },
  "b2-samurai-standoff": {
    title: "Samurai in a Bamboo Forest – Desktop Wallpaper",
    description: "Lightning illuminates a samurai in a bamboo grove. Preview this anime wallpaper for a widescreen desktop and download the original {size} file.",
  },
  "sakura-nights": {
    title: "Anime Cherry Blossoms at Night – Phone Wallpaper",
    description: "An anime girl stands beneath glowing cherry blossoms at night. Preview the portrait wallpaper on your phone and download the {size} original for free.",
  },
};

export function wallpaperSeo(locale: string, wallpaper: PresetWallpaper) {
  if (!wallpaper.canOfferDownload || !wallpaper.image) return null;
  if (locale === "ko" && wallpaper.id === "b2-dreamcore-doorfield") {
    return {
      title: "구름 들판의 문, 드림코어 PC 배경화면",
      description: `구름이 가득한 들판에 서로 다른 하늘로 통하는 문이 서 있습니다. ${wallpaper.width} × ${wallpaper.height} 원본을 회원 가입 없이 무료로 다운로드하세요.`,
    };
  }
  if (locale !== "en") return null;
  const copy = english[wallpaper.id];
  if (!copy) return null;
  return {
    title: copy.title,
    description: copy.description.replace("{size}", `${wallpaper.width} × ${wallpaper.height}`),
  };
}

// Manufacturer display pixels, checked against the linked official
// specifications on 2026-12-14. Portrait orientation; OS crop/zoom may vary.
export const DEVICE_WALLPAPER_SIZES = [
  { model: "iPhone 16", width: 1179, height: 2556, source: "https://support.apple.com/en-gb/121029" },
  { model: "iPhone 16 Pro", width: 1206, height: 2622, source: "https://support.apple.com/en-us/121031" },
  { model: "Galaxy S25", width: 1080, height: 2340, source: "https://www.samsung.com/uk/support/mobile-devices/what-are-the-differences-between-the-galaxy-s25-ultra-s25-plus-and-s25/" },
  { model: "Galaxy S25+", width: 1440, height: 3120, source: "https://www.samsung.com/uk/support/mobile-devices/what-are-the-differences-between-the-galaxy-s25-ultra-s25-plus-and-s25/" },
  { model: "Galaxy S25 Ultra", width: 1440, height: 3120, source: "https://www.samsung.com/uk/support/mobile-devices/what-are-the-differences-between-the-galaxy-s25-ultra-s25-plus-and-s25/" },
  { model: "iPad Air 11-inch (M3)", width: 1640, height: 2360, source: "https://support.apple.com/en-gb/122241" },
  { model: "iPad Air 13-inch (M3)", width: 2048, height: 2732, source: "https://support.apple.com/en-asia/122242" },
] as const;

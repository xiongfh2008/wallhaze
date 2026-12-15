import { describe, expect, it } from "vitest";
import { pageMetadata, PUBLIC_ROBOTS, absoluteLocaleUrl } from "@/lib/seo";
import { routing } from "@/i18n/routing";
import sitemap from "@/app/sitemap";
describe("tool hub metadata", () => {
  it("sets public image previews without changing private noindex", () => {
    const base = { locale: "en", title: "Example", description: "Example" };
    expect(pageMetadata({ ...base, path: "/wallpaper-tools" }).robots).toEqual(PUBLIC_ROBOTS);
    expect(pageMetadata({ ...base, path: "/account", noindex: true }).robots).toEqual({ index: false, follow: false });
  });
  it("lists every localized hub URL", () => {
    const urls = new Set(sitemap().map(item => item.url));
    for (const locale of routing.locales) expect(urls.has(absoluteLocaleUrl(locale, "/wallpaper-tools"))).toBe(true);
  });
});

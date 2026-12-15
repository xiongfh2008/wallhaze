import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";
import { SITE_URL, absoluteLocaleUrl, languageAlternates } from "@/lib/seo";
import { PUBLIC_WALLPAPERS } from "@/lib/wallpapers";
import { WALLPAPER_COLLECTIONS } from "@/lib/collections";
import { publicLiveWallpapers } from "@/lib/public-live-wallpapers";
import { getCommunityWorks } from "@/lib/community";

/**
 * Absolute image URL for a sitemap image node. Wallpaper images are stored as
 * site-local paths ("/images/…"); an absolute https URL is passed through
 * unchanged so a future cross-domain override can't be double-prefixed.
 */
function absoluteImageUrl(image: string): string {
  return image.startsWith("https://") ? image : `${SITE_URL}${image}`;
}

/**
 * Metadata Route for /sitemap.xml.
 *
 * Every public page × all seven languages (English unprefixed, Simplified
 * Chinese under /zh, Japanese under /ja, Korean under /ko, Spanish under
 * /es, French under /fr, German under /de), each with its hreflang
 * alternates — including cleared static wallpaper detail pages. Pending
 * artwork pages are reachable but excluded and marked noindex.
 *
 * No lastModified on purpose:
 * Cache Components forbids dynamic values during prerender, and a hardcoded
 * date would go stale.
 *
 * changeFrequency/priority are hints for crawlers — they do not
 * guarantee any search ranking.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const entries: Array<{
    path: string;
    priority: number;
    changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
    /** Site-local artwork path for cleared wallpaper details; absent elsewhere. */
    image?: string | null;
  }> = [
    { path: "/", priority: 1, changeFrequency: "weekly" },
    { path: "/wallpapers", priority: 0.9, changeFrequency: "weekly" },
    ...(publicLiveWallpapers().length ? [{ path: "/live-wallpapers", priority: 0.7, changeFrequency: "monthly" as const }] : []),
    { path: "/live-wallpaper-guide", priority: 0.6, changeFrequency: "monthly" },
    ...publicLiveWallpapers().map(item => ({path: "/live-wallpapers/" + item.id, priority: 0.6, changeFrequency: "monthly" as const, image: item.poster})),
    // Curated thematic collections (Dreamcore, Anime) — only slugs defined
    // in lib/collections.ts; membership comes from the cleared public list.
    ...WALLPAPER_COLLECTIONS.map((collection) => ({
      path: `/wallpapers/collections/${collection.slug}`,
      priority: 0.7,
      changeFrequency: "weekly" as const,
    })),
    { path: "/wallpaper-guide", priority: 0.6, changeFrequency: "monthly" },
    { path: "/wallpaper-tools", priority: 0.7, changeFrequency: "monthly" },
    { path: "/wallpaper-resizer", priority: 0.8, changeFrequency: "monthly" },
    { path: "/wallpaper-size", priority: 0.7, changeFrequency: "monthly" },
    { path: "/gradient-wallpaper-generator", priority: 0.7, changeFrequency: "monthly" },
    { path: "/solid-color-wallpaper-generator", priority: 0.7, changeFrequency: "monthly" },
    { path: "/studio", priority: 0.8, changeFrequency: "weekly" },
    { path: "/community", priority: 0.8, changeFrequency: "weekly" },
    // FE09 content pages, including the effective legal pages. Deliberately
    // EXCLUDED: account-private pages (/login /signup /account /credits
    // /my-creations — noindex).
    { path: "/about", priority: 0.5, changeFrequency: "monthly" },
    { path: "/faq", priority: 0.5, changeFrequency: "monthly" },
    { path: "/help", priority: 0.5, changeFrequency: "monthly" },
    { path: "/contact", priority: 0.4, changeFrequency: "monthly" },
    { path: "/pricing", priority: 0.6, changeFrequency: "monthly" },
    { path: "/privacy", priority: 0.3, changeFrequency: "yearly" },
    { path: "/terms", priority: 0.3, changeFrequency: "yearly" },
    { path: "/acceptable-use", priority: 0.3, changeFrequency: "yearly" },
    // Only cleared artwork is indexable. Pending detail pages stay reachable
    // for transparency but are noindex and deliberately excluded here.
    // Each cleared detail URL carries its publicly displayed artwork as an
    // image:image/image:loc node (same artwork on every locale variant).
    ...PUBLIC_WALLPAPERS.map((wallpaper) => ({
      path: `/wallpapers/${wallpaper.id}`,
      priority: 0.6,
      changeFrequency: "monthly" as const,
      image: wallpaper.image,
    })),
    // Community work pages only include explicitly published + displayable
    // records; platform samples and human-reviewed submissions share this
    // route but remain separately labelled in the UI.
    ...getCommunityWorks().map((work) => ({
      path: `/community/${work.slug}`,
      priority: 0.5,
      changeFrequency: "monthly" as const,
    })),
  ];

  return entries.flatMap(({ path, priority, changeFrequency, image }) =>
    // One independent <url> per locale: crawlers discover every language
    // directly from <loc> instead of only via hreflang alternates. The
    // alternates block still lists all locales + x-default on every entry.
    routing.locales.map((locale) => ({
      url: absoluteLocaleUrl(locale, path),
      changeFrequency,
      priority,
      ...(image ? { images: [absoluteImageUrl(image)] } : {}),
      alternates: {
        languages: languageAlternates(path),
      },
    }))
  );
}

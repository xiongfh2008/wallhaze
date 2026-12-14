import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * i18n + routing integrity for the FE05–FE09 pages.
 *
 * - All seven message files must keep EXACTLY the same key set — a missing
 *   translation would render raw keys for real users.
 * - Every nav/footer destination must exist as a real page — no dead links.
 * - Account-private pages must carry noindex in their metadata; public
 *   content pages (including the effective legal pages) must not.
 * - The sitemap must include public content pages, legal pages, cleared
 *   wallpaper details and published community works, and must exclude
 *   noindex pages.
 */

const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const messagesDir = path.join(webRoot, "messages");
const LOCALES = ["en", "zh", "ja", "ko", "es", "fr", "de"] as const;

function keySet(value: unknown, prefix = ""): string[] {
  if (value === null || typeof value !== "object") return [prefix];
  return Object.entries(value as Record<string, unknown>).flatMap(([key, v]) =>
    keySet(v, prefix ? `${prefix}.${key}` : key)
  );
}

function readMessages(locale: string): Record<string, unknown> {
  return JSON.parse(readFileSync(path.join(messagesDir, `${locale}.json`), "utf8"));
}

/** Route registry — single source of truth for this test. */
const PUBLIC_CONTENT_ROUTES = [
  "/wallpaper-resizer",
  "/wallpaper-tools",
  "/wallpaper-size",
  "/gradient-wallpaper-generator",
  "/solid-color-wallpaper-generator",
  "/wallpaper-guide",
  "/about",
  "/faq",
  "/help",
  "/contact",
  "/community",
  // Effective legal pages: public, indexable, no sign-in required.
  "/privacy",
  "/terms",
] as const;
const PRIVATE_ROUTES = [
  "/login",
  "/signup",
  "/account",
  "/account/settings",
  "/account/orders",
  "/credits",
  "/my-creations",
] as const;
const NOINDEX_ROUTES: readonly string[] = [...PRIVATE_ROUTES];

function pageFile(route: string): string {
  return path.join(webRoot, "app", "[locale]", ...route.split("/"), "page.tsx");
}

describe("i18n parity (7 locales)", () => {
  it("all seven message files share the exact same key set", () => {
    const base = keySet(readMessages("en")).sort();
    expect(base.length).toBeGreaterThan(500); // real content, not empty shells

    for (const locale of LOCALES.slice(1)) {
      const keys = keySet(readMessages(locale)).sort();
      expect(keys, `locale ${locale}`).toEqual(base);
    }
  });

  it("new FE05–FE09 namespaces exist with real copy in every locale", () => {
    for (const locale of LOCALES) {
      const messages = readMessages(locale);
      for (const ns of ["auth", "account", "wallet", "creations", "about", "faq", "help", "contact", "privacy", "terms"]) {
        expect(messages[ns], `${locale}.${ns}`).toBeTypeOf("object");
      }
    }
  });
});

describe("route registry (no dead links)", () => {
  it("every FE05–FE09 route exists as a page file", () => {
    for (const route of [...PUBLIC_CONTENT_ROUTES, ...PRIVATE_ROUTES]) {
      expect(existsSync(pageFile(route)), `missing page for ${route}`).toBe(true);
    }
  });

  it("noindex: private pages declare it, public pages (incl. legal) do not", () => {
    for (const route of NOINDEX_ROUTES) {
      const source = readFileSync(pageFile(route), "utf8");
      expect(source, `${route} must be noindex`).toContain("noindex: true");
    }
    for (const route of PUBLIC_CONTENT_ROUTES) {
      const source = readFileSync(pageFile(route), "utf8");
      expect(source, `${route} must stay indexable`).not.toContain("noindex");
    }
  });
});

describe("sitemap", () => {
  it("includes public content pages, legal pages + 94 cleared wallpapers; excludes noindex pages", async () => {
    const { default: buildSitemap } = await import("../app/sitemap");
    const siteUrl = "https://wallhaze.com";
    const entries = buildSitemap();
    const paths = entries.map((entry) =>
      entry.url.startsWith(siteUrl) ? entry.url.slice(siteUrl.length) : entry.url
    );

    for (const route of PUBLIC_CONTENT_ROUTES) {
      expect(paths).toContain(route);
    }
    // Detail pages only — /wallpapers/collections/* curated pages are a
    // separate route type and are asserted below.
    const wallpapers = paths.filter(
      (p) => p.startsWith("/wallpapers/") && !p.startsWith("/wallpapers/collections/")
    );
    expect(wallpapers).toHaveLength(94); // + 3 paper-sunshine wallpapers (2026-11-15 owner release)
    // Curated collections: exactly the slugs defined in lib/collections.ts.
    const { WALLPAPER_COLLECTIONS } = await import("../lib/collections");
    const collectionPaths = paths.filter((p) => p.startsWith("/wallpapers/collections/"));
    expect(collectionPaths).toHaveLength(WALLPAPER_COLLECTIONS.length);
    const communityWorks = paths.filter((p) => p.startsWith("/community/"));
    // Sitemap lists real submissions only — never demo seed pages.
    expect(communityWorks).toHaveLength(0);

    for (const route of NOINDEX_ROUTES) {
      expect(paths, `${route} must not be in the sitemap`).not.toContain(route);
    }
  });

  it("attaches exactly one absolute image node to every cleared wallpaper URL, and to nothing else", async () => {
    const { default: buildSitemap } = await import("../app/sitemap");
    const { PUBLIC_WALLPAPERS } = await import("../lib/wallpapers");
    const entries = buildSitemap();

    const withImages = entries.filter((e) => e.images?.length);
    // One image node per locale variant of every cleared detail page (66 × 7).
    expect(withImages).toHaveLength(PUBLIC_WALLPAPERS.length * 7);
    expect(withImages.every((e) => e.images!.length === 1)).toBe(true);

    const wallpaperUrls = new Set(
      PUBLIC_WALLPAPERS.flatMap((w) => [
        `https://wallhaze.com/wallpapers/${w.id}`,
        ...["zh", "ja", "ko", "es", "fr", "de"].map(
          (l) => `https://wallhaze.com/${l}/wallpapers/${w.id}`
        ),
      ])
    );
    for (const entry of withImages) {
      expect(wallpaperUrls.has(entry.url), `${entry.url} must be a wallpaper detail URL`).toBe(true);
      const [image] = entry.images!;
      expect(image.startsWith("https://wallhaze.com/images/"), image).toBe(true);
      const slug = entry.url.replace(/.*\/wallpapers\//, "");
      const wallpaper = PUBLIC_WALLPAPERS.find((w) => w.id === slug);
      expect(image, slug).toBe(`https://wallhaze.com${wallpaper!.image}`);
    }
    // Non-detail URLs (home, gallery, legal, studio…) carry no image nodes.
    const nonWallpaper = entries.filter((e) => !e.url.includes("/wallpapers/"));
    expect(nonWallpaper.every((e) => !e.images?.length)).toBe(true);
  });
});

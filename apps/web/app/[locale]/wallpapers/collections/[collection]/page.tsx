import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import {
  WALLPAPER_COLLECTIONS,
  getCollection,
  getCollectionWallpapers,
  collectionGroups,
  relatedCollections,
} from "@/lib/collections";
import {
  absoluteLocaleUrl,
  languageAlternates,
  OG_LOCALE,
} from "@/lib/seo";
import Footer from "@/components/Footer";
import SharePage from "@/components/SharePage";
import { shareImages } from "@/lib/share-metadata";
import Header from "@/components/Header";
import { WallpaperLinkCard } from "@/components/FeaturedWallpapers";

/**
 * /wallpapers/collections/[collection] — curated thematic gallery pages
 * grouped by device. Only collection slugs whitelisted in
 * lib/collections.ts render; unknown slugs 404. Membership is derived from
 * the public wallpaper list, so a collection can never reference artwork
 * that is not cleared for public display.
 *
 * The route is a static segment ("collections") and therefore resolves
 * before /wallpapers/[slug]; no preset slug is named "collections", so
 * there is no URL conflict with detail pages.
 */

interface CollectionPageProps {
  params: Promise<{ locale: string; collection: string }>;
}

export function generateStaticParams() {
  return WALLPAPER_COLLECTIONS.map((collection) => ({
    collection: collection.slug,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; collection: string }>;
}): Promise<Metadata> {
  const { locale, collection: slug } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const collection = getCollection(slug);
  if (!collection) return {};
  const t = await getTranslations({ locale, namespace: "collections" });
  const metaTitleKey = `${collection.slug}.metaTitle`;
  const metaDescriptionKey = `${collection.slug}.metaDescription`;
  const title = t.has(metaTitleKey) ? t(metaTitleKey) : t(`${collection.slug}.title`);
  const description = t.has(metaDescriptionKey)
    ? t(metaDescriptionKey)
    : t(`${collection.slug}.intro`);

  const path = `/wallpapers/collections/${collection.slug}`;

  const cover = shareImages(collection.coverId, getCollectionWallpapers(collection));
  return {
    title,
    description,
    alternates: {
      canonical: absoluteLocaleUrl(locale, path),
      languages: languageAlternates(path),
    },
    openGraph: {
      ...cover,
      type: "website",
      locale: OG_LOCALE[locale],
      url: absoluteLocaleUrl(locale, path),
      siteName: "WallHaze",
      title,
      description,
    },
    twitter: {
      ...cover,
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default async function WallpaperCollectionPage({
  params,
}: CollectionPageProps) {
  const { locale, collection: slug } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  const collection = getCollection(slug);
  if (!collection) {
    notFound();
  }
  setRequestLocale(locale);

  const t = await getTranslations("collections");
  const tWallpapers = await getTranslations("galleryWallpapers");
  const tStyles = await getTranslations("styleLabels");
  const tDetail = await getTranslations("detail");
  const tMeta = await getTranslations("meta");

  const titleKey = `${collection.slug}.title`;
  const introKey = `${collection.slug}.intro`;
  const title = t.has(titleKey) ? t(titleKey) : collection.slug;
  const intro = t.has(introKey) ? t(introKey) : "";
  const headings = collection.slug === "anime" ? "anime.headings" : "headings";
  const groups = collectionGroups(collection).map((group) => ({
    ...group,
    heading: t(`${headings}.${group.id}`),
  }));
  const ordered = Array.from(new Map(groups.flatMap((group) => group.works).map(w=>[w.id,w])).values());
  const neighbors=relatedCollections(collection);
  const phone = groups.find((group) => group.id === "phone");
  const desktop = groups.find((group) => group.id === "desktop");
  // Don't publish stale counts or a link to a withdrawn original.
  const examples = collection.slug === "dreamcore"
    ? ordered.filter((item) => ["b2-magic-forest-well", "b2-dreamcore-doorfield"].includes(item.id))
    : [];
  const summary = collection.slug === "dreamcore" && phone && desktop && groups.length === 2
    ? t("dreamcore.counts", { phone: phone.works.length, desktop: desktop.works.length })
    : intro;
  const pageLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: title,
    description: summary,
    url: absoluteLocaleUrl(locale, `/wallpapers/collections/${collection.slug}`),
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: ordered.length,
      itemListElement: ordered.map((item, index) => ({
        "@type": "ListItem",
        position: index + 1,
        url: absoluteLocaleUrl(locale, `/wallpapers/${item.id}`),
      })),
    },
  };

  // Real hierarchy only: Home → Wallpapers → this collection.
  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: tMeta("breadcrumbHome"),
        item: absoluteLocaleUrl(locale, "/"),
      },
      {
        "@type": "ListItem",
        position: 2,
        name: tMeta("breadcrumbWallpapers"),
        item: absoluteLocaleUrl(locale, "/wallpapers"),
      },
      {
        "@type": "ListItem",
        position: 3,
        name: title,
        item: absoluteLocaleUrl(locale, `/wallpapers/collections/${collection.slug}`),
      },
    ],
  };

  return (
    <div className="relative flex-1 overflow-x-clip">
      <Header />
      <main className="relative mx-auto w-full max-w-6xl px-6 pb-24 pt-28 md:pb-32 md:pt-36">
        <Link
          href="/wallpapers"
          className="inline-flex items-center gap-2 text-sm text-zinc-400 transition hover:text-white"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
            className="h-4 w-4"
          >
            <path d="M19 12H5m6-6-6 6 6 6" />
          </svg>
          {tDetail("backToGallery")}
        </Link>

        <div className="mt-8 max-w-2xl">
          <p className="text-xs font-medium uppercase tracking-[0.25em] text-violet-300">
            {t("browseLabel")}
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight md:text-5xl">
            {title}
          </h1>
          <p className="mt-4 leading-relaxed text-zinc-400">{summary}</p>
        </div>

        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-zinc-300">
          {t("downloadGuide")}{" "}
          <Link href="/terms#downloads" className="text-violet-300 underline underline-offset-4">
            {t("termsLink")}
          </Link>
        </p>
        {(collection.device || collection.exactSize) && <p className="mt-3 text-sm text-zinc-300">{t("sizeHelp")} <Link href="/wallpaper-size" className="text-violet-300 underline">{t("sizeGuideLink")}</Link>{" · "}<Link href="/wallpaper-resizer" className="text-violet-300 underline">{t("resize")}</Link></p>}
        {examples.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
            {examples.map((item) => (
              <Link key={item.id} href={`/wallpapers/${item.id}`} className="text-violet-200 hover:underline">
                {tWallpapers(`${item.id}.title`)} · {item.width} × {item.height}
              </Link>
            ))}
          </div>
        )}
        <nav aria-label={title} className="mt-6 flex flex-wrap gap-2">
          {groups.map(({ id, heading, works }) => (
            <a key={id} href={`#${id}`} className="rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm text-violet-200 hover:bg-white/10">
              {heading} · {works.length}
            </a>
          ))}
          <SharePage surface="collection" title={title}
            url={absoluteLocaleUrl(locale, `/wallpapers/collections/${collection.slug}`)} />
        </nav>
        {groups.map(({ id, heading, works }, groupIndex) => (
          <section key={id} id={id} className="mt-10 scroll-mt-24" aria-labelledby={`heading-${id}`}>
            <h2 id={`heading-${id}`} className="mb-5 text-2xl font-semibold">
              {heading} <span className="text-base text-zinc-400">({works.length})</span>
            </h2>
            <div className={id === "phone"
              ? "grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 md:gap-5"
              : "grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 md:gap-6"
            }>
              {works.map((item, index) => {
                const name = tWallpapers.has(`${item.id}.title`)
                  ? tWallpapers(`${item.id}.title`)
                  : item.title;
                return (
                  <WallpaperLinkCard
                    sizes={id === "phone"
                      ? "(min-width: 1152px) 261px, (min-width: 1024px) calc((100vw - 108px) / 4), (min-width: 768px) calc((100vw - 88px) / 3), (min-width: 640px) calc((100vw - 72px) / 3), calc((100vw - 60px) / 2)"
                      : "(min-width: 1152px) 352px, (min-width: 768px) calc((100vw - 96px) / 3), (min-width: 640px) calc((100vw - 64px) / 2), calc(100vw - 48px)"
                    }
                    key={item.id}
                    wallpaper={item}
                    title={name}
                    alt={tWallpapers.has(`${item.id}.alt`)
                      ? tWallpapers(`${item.id}.alt`)
                      : item.alt}
                    styleLabel={tStyles(item.styleId)}
                    viewLabel={tDetail("relatedCardAria", { title: name })}
                    priority={groupIndex === 0 && index === 0}
                  />
                );
              })}
            </div>
          </section>
        ))}
        {neighbors.length>0 && <section className="mt-12 border-t border-white/10 pt-6" aria-labelledby="related-collections-title">
          <h2 id="related-collections-title" className="text-xl font-semibold">{t("relatedCollections")}</h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{neighbors.map(({collection:other,shared})=><li key={other.slug}><Link href={`/wallpapers/collections/${other.slug}`} className="block rounded-xl border border-white/10 p-4 hover:border-violet-400/50"><span className="font-medium">{t(`${other.slug}.title`)}</span><span className="mt-1 block text-sm text-zinc-400">{t("sharedWallpapers",{count:shared})}</span></Link></li>)}</ul>
        </section>}
      </main>
      <Footer />
      <script
        type="application/ld+json"
        // Static JSON derived from validated static data — no user input.
        dangerouslySetInnerHTML={{ __html: JSON.stringify([breadcrumbLd, pageLd]).replace(/</g, "\\u003c") }}
      />
    </div>
  );
}

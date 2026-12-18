import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import {
  PRESET_WALLPAPERS,
  getRelatedWallpapers,
  getWallpaperBySlug,
  styleCategoryOf,
} from "@/lib/wallpapers";
import {
  absoluteLocaleUrl,
  languageAlternates,
  OG_LOCALE,
  PUBLIC_ROBOTS,
} from "@/lib/seo";
import Footer from "@/components/Footer";
import FullscreenPreview from "@/components/FullscreenPreview";
import Header from "@/components/Header";
import { thumbnailUrl } from "@/lib/images";
import SharePage from "@/components/SharePage";
import SaveGalleryWallpaper from "@/components/SaveGalleryWallpaper";
import WallpaperDownloadButton from "@/components/WallpaperDownloadButton";
import { CREATE_SIMILAR_VARIANTS, GENERIC_REFERENCE_VARIANT, publicGalleryReference } from "@/lib/wallpapers";
import { buildCreateSimilarHref } from "@/lib/studio/restore";
import { ASPECT_RATIOS } from "@/lib/sizes";
import { WallpaperLinkCard } from "@/components/FeaturedWallpapers";
import GalleryReturn from "@/components/gallery/GalleryReturn";
import WallpaperImage from "@/components/WallpaperImage";
import WallpaperDeviceBadge from "@/components/media/WallpaperDeviceBadge";
import WallpaperDevicePreview from "@/components/media/WallpaperDevicePreview";
import { formatAspectRatio } from "@/lib/media";
import WallpaperSizeLinks from "@/components/WallpaperSizeLinks";
import DeviceCreationLinks from "@/components/DeviceCreationLinks";
import { publicImageFacts, wallpaperImageMetadata } from "@/lib/image-seo";
import { wallpaperSeo } from "@/lib/wallpaper-seo";
import { collectionsForWallpaper } from "@/lib/collections";
import { MEDIA_RIGHTS } from "@/lib/media-rights";

/**
 * /wallpapers/[slug] — static detail page for one preset wallpaper.
 * Everything renders from lib/wallpapers.ts + the localized messages; the
 * slug IS the stable preset id, so URLs are permanent and shareable.
 *
 * Honesty rules:
 * - Only fields that actually exist are shown (title, style, family,
 *   description). No fake dimensions, view counts or download counts.
 * - Every wallpaper ships with license "review-pending" until individually
 *   audited — the UI shows exactly that, never "commercial use allowed".
 * - Localized titles/alt texts fall back to the English source when a
   translation is missing (never machine-fabricated copy).
 */

interface DetailPageProps {
  params: Promise<{ locale: string; slug: string }>;
}

export function generateStaticParams() {
  // Slugs only — the locale segment comes from the parent layout.
  return PRESET_WALLPAPERS.map((wallpaper) => ({ slug: wallpaper.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const wallpaper = getWallpaperBySlug(slug);
  if (!wallpaper) return {};

  // English source strings are the fallback policy for per-wallpaper copy;
  // translations exist for every preset today and are used when present.
  const tWallpapers = await getTranslations({locale,namespace:"galleryWallpapers"});
  const tMeta = await getTranslations({locale,namespace:"meta"});
  const titleKey = `${wallpaper.id}.title`;
  const altKey = `${wallpaper.id}.alt`;
  const descKey = `${wallpaper.id}.description`;
  const title = tWallpapers.has(titleKey)
    ? tWallpapers(titleKey)
    : wallpaper.title;
  // Description carries its own localized marketing copy when a registry
  // package provides it; the alt stays the image description otherwise.
  const description = tWallpapers.has(descKey)
    ? tWallpapers(descKey)
    : tWallpapers.has(altKey)
      ? tWallpapers(altKey)
      : wallpaper.alt;
  const pending = !wallpaper.canPubliclyDisplay;
  const editorial = wallpaperSeo(locale, wallpaper);
  // Localized per-locale title suffix (meta.detailTitleSuffix) — the suffix
  // used to be hardcoded English, producing mixed-language <title> tags on
  // the six non-English locales.
  const seoTitle = pending
    ? `${title} — Wallpaper · License Review`
    : editorial?.title ?? (tWallpapers.has(`${wallpaper.id}.seoTitle`) ? tWallpapers(`${wallpaper.id}.seoTitle`) : `${title} — ${tMeta("detailTitleSuffix")}`);
  // Meta description carries the file's real, verifiable specs (pixel
  // dimensions + download status) — never fabricated numbers.
  const metaDescription = pending
    ? description
    : editorial?.description ?? (tWallpapers.has(`${wallpaper.id}.seoDescription`) ? tWallpapers(`${wallpaper.id}.seoDescription`) : `${description} · ${wallpaper.width}×${wallpaper.height}px${wallpaper.canOfferDownload ? " · "+tMeta("detailDownloadSuffix") : ""}`);

  const path = `/wallpapers/${wallpaper.id}`;
  const image = pending ? null : wallpaper.image;

  return {
    // Intake can provide a complete title. Only unbranded titles need the layout suffix.
    title: seoTitle.endsWith(" | WallHaze") ? { absolute: seoTitle } : seoTitle,
    description: metaDescription,
    // Pending artwork must not be indexed or exposed through social cards
    // while its display rights are unresolved.
    robots: pending ? { index: false, follow: false } : PUBLIC_ROBOTS,
    alternates: {
      canonical: absoluteLocaleUrl(locale, path),
      languages: languageAlternates(path),
    },
    openGraph: {
      type: "website",
      locale: OG_LOCALE[locale],
      url: absoluteLocaleUrl(locale, path),
      siteName: "WallHaze",
      title: seoTitle,
      description: metaDescription,
      ...(image ? { images: [{ url: image, alt: description, width: wallpaper.width, height: wallpaper.height }] } : {}),
    },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      title: seoTitle,
      description: metaDescription,
      ...(image ? { images: [{ url: image, alt: description, width: wallpaper.width, height: wallpaper.height }] } : {}),
    },
  };
}

export default async function WallpaperDetailPage({ params }: DetailPageProps) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  const wallpaper = getWallpaperBySlug(slug);
  if (!wallpaper) {
    notFound();
  }

  const tWallpapers = await getTranslations("galleryWallpapers");
  const tStyles = await getTranslations("styleLabels");
  const tGroups = await getTranslations("groupLabels");
  const t = await getTranslations("detail");
  const tLive = await getTranslations("liveGallery");
  const tMeta = await getTranslations("meta");

  const titleKey = `${wallpaper.id}.title`;
  const altKey = `${wallpaper.id}.alt`;
  const title = tWallpapers.has(titleKey)
    ? tWallpapers(titleKey)
    : wallpaper.title;
  const description = tWallpapers.has(altKey)
    ? tWallpapers(altKey)
    : wallpaper.alt;

  const category = styleCategoryOf(wallpaper.styleId);
  const categoryLabel = category
    ? tGroups(category)
    : t("categoryFallback");
  const styleLabel = tStyles(wallpaper.styleId);
  const ratioLabel = formatAspectRatio(wallpaper.width, wallpaper.height);
  const portrait = wallpaper.height > wallpaper.width;

  const editorial = wallpaperSeo(locale, wallpaper);
  const tCollections = await getTranslations("collections");
  const collections = collectionsForWallpaper(wallpaper);
  const related = getRelatedWallpapers(wallpaper.id, 8);
  const licenseLabel =
    wallpaper.license === "self-authored"
      ? t("selfAuthored")
      : wallpaper.license === "verified"
        ? t("licenseVerified")
        : t("licenseBadge");

  const imageFacts = publicImageFacts(wallpaper);
  const tDevices = await getTranslations("devices");
  const termsHref = "/terms#downloads";
  const devicesLabel = wallpaper.nativeDevices.map(device => tDevices(device)).join(" / ");
  const descKey = wallpaper.id+".description";
  const editorialDescription = editorial?.description ?? (tWallpapers.has(descKey) ? tWallpapers(descKey) : description);

  // "Create similar" Studio handoff: style continuation with the wallpaper
  // as the REFERENCE image. The handoff is STRUCTURED — wallpaper slug,
  // variant id, device, ratio and the reference path. The internal prompt
  // template never travels in the URL; the Studio resolves it from the
  // CREATE_SIMILAR_VARIANTS whitelist by the ids alone. Only public
  // wallpapers get the handoff.
  const closestRatioId = (w: number, h: number): string | null => {
    const value = w / h;
    let best: string | null = null;
    let bestDelta = Number.POSITIVE_INFINITY;
    for (const option of ASPECT_RATIOS) {
      const delta = Math.abs(option.value - value);
      if (delta < bestDelta) {
        bestDelta = delta;
        best = option.id;
      }
    }
    return best;
  };
  const variants = CREATE_SIMILAR_VARIANTS[wallpaper.id] ?? (publicGalleryReference(wallpaper.id) ? [GENERIC_REFERENCE_VARIANT] : undefined);
  const buildVariantHref = (variantId: string) =>
    wallpaper.image
      ? buildCreateSimilarHref({
          wallpaperId: wallpaper.id,
          variantId,
          device: wallpaper.nativeDevices[0] ?? "phone",
          ratio: closestRatioId(wallpaper.width, wallpaper.height),
          // The wallpaper itself rides along as the reference image: the
          // studio restores it into the subject-photo slot (image-edit
          // pipeline), so visitors can iterate on this exact artwork.
          ref: wallpaper.image,
        })
      : null;
  const faithfulHref = variants ? buildVariantHref(variants[0].id) : null;
  const jsonLd=wallpaperImageMetadata(wallpaper,locale,{name:title,description:editorialDescription});

  // Real hierarchy only: Home → Wallpapers → this artwork.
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
        item: absoluteLocaleUrl(locale, `/wallpapers/${wallpaper.id}`),
      },
    ],
  };
  const ldNodes = [jsonLd, breadcrumbLd].filter(Boolean);

  return (
    <div className="relative flex-1 overflow-x-clip">
      <Header />
      <main className="relative mx-auto w-full max-w-6xl px-4 pb-24 pt-20 sm:px-6 md:pb-32 md:pt-36">
        {/* Back to gallery — the first focusable page element */}
        <GalleryReturn id={wallpaper.id}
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
          {t("backToGallery")}
        </GalleryReturn>

        <div className="mt-3 grid gap-3 sm:mt-6 sm:gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-14">
          {/* The stage uses the file's real width/height, so a portrait
              artwork is genuinely portrait — no 3:4 box, bars or crop. */}
          <div className="flex w-full justify-center lg:sticky lg:top-28 lg:self-start has-[[role=dialog]]:z-[100]">
            <div
              className={`relative w-full overflow-hidden rounded-2xl border border-white/10 shadow-2xl shadow-black/50 ${
                portrait ? "max-w-[min(24svh,26rem)] lg:max-w-[26rem]" : ""
              }`}
              style={{ aspectRatio: `${wallpaper.width} / ${wallpaper.height}` }}
            >
              <div className={`absolute inset-0 bg-gradient-to-br ${wallpaper.gradient} opacity-30`} />
              {wallpaper.image ? (
                <FullscreenPreview>
                  <WallpaperImage
                    src={wallpaper.image}
                    alt={description}
                    gradient={wallpaper.gradient}
                    // Real intrinsic dimensions from the file — lets browsers
                    // reserve the exact layout box (CLS) and gives image
                    // crawlers the display size alongside the ImageObject data.
                    width={wallpaper.width}
                    height={wallpaper.height}
                    eager
                    priority
                    className="relative h-full w-full object-contain"
                  />
                </FullscreenPreview>
              ) : (
                <div className="relative flex h-full w-full items-center justify-center p-8">
                  <p className="max-w-[18rem] text-center text-sm font-medium leading-relaxed text-amber-100/90">
                    {t("imageRestricted")}
                  </p>
                </div>
              )}
            </div>
          </div>

          <div>
            <p className="text-xs font-medium uppercase tracking-[0.25em] text-violet-300">
              {categoryLabel}
            </p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:mt-3 sm:text-3xl md:text-4xl">
              {editorial?.title ?? title}
            </h1>
            {editorial && <p className="mt-2 text-lg text-zinc-400">{title}</p>}
            {wallpaper.canOfferDownload && wallpaper.image ? (
              <div className="mt-3 space-y-3 sm:mt-5">
                <WallpaperDownloadButton
                  key={wallpaper.id}
                  wallpaperId={wallpaper.id}
                  dimensions={`${wallpaper.width} × ${wallpaper.height}`}
                  device={wallpaper.nativeDevices[0]}
                  title={title}
                  image={wallpaper.image}
                  create={{ href: faithfulHref ?? `/studio?style=${wallpaper.styleId}`, mode: faithfulHref ? "similar" : "style" }}
                  related={related.filter((item) => item.canOfferDownload && item.image)
                    .slice(0, 2).map((item) => ({
                      id: item.id, thumb: thumbnailUrl(item.image!),
                      title: tWallpapers.has(`${item.id}.title`) ? tWallpapers(`${item.id}.title`) : item.title,
                    }))}
                />
                <p className="text-xs leading-relaxed text-zinc-400">
                  {t("downloadOriginalNote", { width: wallpaper.width, height: wallpaper.height })}
                </p>
                {wallpaper.image.startsWith("/images/") && <WallpaperSizeLinks artwork={wallpaper.id} initialDevice={wallpaper.nativeDevices[0] ?? "phone"} />}
                <div className="flex flex-wrap items-center gap-3">
                  <Link href={`/wallpaper-resizer?art=${wallpaper.id}`} prefetch={false}
                    className="inline-flex min-h-10 items-center rounded-full border border-violet-400/30 bg-violet-400/5 px-4 text-sm text-violet-200 hover:border-violet-300">
                    {t("resize")}
                  </Link>
                  <SaveGalleryWallpaper key={"save-"+wallpaper.id} id={wallpaper.id} />
                  <SharePage key={wallpaper.id} title={title} surface="detail" wallpaperId={wallpaper.id}
                    url={absoluteLocaleUrl(locale, `/wallpapers/${wallpaper.id}`)} />
                </div>
              </div>
            ) : (
              <p className="mt-5 max-w-xs text-xs leading-relaxed text-amber-200/80">
                {t("downloadRestricted")}
              </p>
            )}
            {collections.length > 0 && (
              <nav className="mt-4 flex flex-wrap gap-3 text-sm" aria-label={tCollections("browseLabel")}>
                {collections.map((collection) => (
                  <Link
                    key={collection.slug}
                    href={`/wallpapers/collections/${collection.slug}`}
                    className="text-violet-300 underline-offset-4 hover:underline"
                  >
                    {tCollections(`${collection.slug}.title`)}
                  </Link>
                ))}
              </nav>
            )}
            <dl className="mt-6 space-y-3 text-sm">
              <div className="flex gap-2">
                <dt className="shrink-0 font-medium text-zinc-500">
                  {t("styleLabel")}
                </dt>
                <dd className="text-zinc-200">{styleLabel}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="shrink-0 font-medium text-zinc-500">
                  {t("familyLabel")}
                </dt>
                <dd className="text-zinc-200">{categoryLabel}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="shrink-0 font-medium text-zinc-500">
                  {t("dimensionsLabel")}
                </dt>
                <dd className="text-zinc-200">
                  {wallpaper.width} × {wallpaper.height} · {ratioLabel}
                </dd>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <dt className="shrink-0 font-medium text-zinc-500">
                  {t("nativeDeviceLabel")}
                </dt>
                <dd>
                  <WallpaperDeviceBadge
                    devices={wallpaper.nativeDevices}
                    ratio={ratioLabel}
                  />
                </dd>
              </div>
            </dl>

            <p className="mt-6 leading-relaxed text-zinc-400">
              {editorialDescription}
            </p>

            {imageFacts && <section aria-labelledby="file-facts-title" className="mt-6 rounded-2xl border border-white/10 p-4">
              <h2 id="file-facts-title" className="font-semibold">{t("fileFacts")}</h2>
              <p className="mt-2 text-sm leading-relaxed text-zinc-300">{t("fileSummary",{title,width:wallpaper.width,height:wallpaper.height,format:imageFacts.format,devices:devicesLabel})}</p>
              {imageFacts.record.bytes && <p className="mt-2 text-sm text-zinc-400">{t("fileSize",{size:(imageFacts.record.bytes/1024).toLocaleString(locale,{maximumFractionDigits:1})})}</p>}
              {imageFacts.downloadable ? <p className="mt-2 text-sm text-zinc-300">{t("freePersonal")} <Link href={termsHref} className="text-violet-300 underline">{tCollections("termsLink")}</Link></p> : <p className="mt-2 text-sm text-zinc-400">{t("displayOnly")}</p>}
              {imageFacts.downloadable && <p className="mt-2 text-sm"><Link href="/wallpaper-size" className="text-violet-300 underline">{tCollections("sizeGuideLink")}</Link>{" · "}<Link href="/wallpaper-guide" className="text-violet-300 underline">{t("setupGuide")}</Link></p>}
            </section>}

            {/* Licensing: honest per-wallpaper status, never auto-approved. */}
            <div
              className={`mt-8 rounded-2xl border p-4 ${
                wallpaper.license === "verified"
                  ? "border-emerald-400/20 bg-emerald-950/10"
                  : wallpaper.license === "self-authored"
                    ? "border-violet-400/20 bg-violet-950/10"
                    : "border-amber-400/20 bg-amber-950/20"
              }`}
            >
              <p
                className={`flex items-center gap-2 text-sm font-medium ${
                  wallpaper.license === "verified"
                    ? "text-emerald-200"
                    : wallpaper.license === "self-authored"
                      ? "text-violet-200"
                      : "text-amber-200"
                }`}
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden
                  className="h-4 w-4 shrink-0"
                >
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 8v4M12 16h.01" />
                </svg>
                {licenseLabel}
              </p>
              {wallpaper.license === "review-pending" && (
                <p className="mt-2 text-xs leading-relaxed text-amber-200/70">
                  {t("licenseNotice")}
                </p>
              )}
              {wallpaper.license === "self-authored" &&
                (() => {
                  // Mirrors ImageObject copyrightNotice: © only where the
                  // registry supports it (human-authored); AI originals show
                  // the no-claim attribution instead; unknown shows nothing.
                  const record = MEDIA_RIGHTS.find(
                    (asset) => asset.path === wallpaper.image
                  );
                  const label =
                    !record || record.aiGenerated === "unknown"
                      ? null
                      : record.aiGenerated === true
                        ? t("aiOriginal")
                        : "© WallHaze";
                  return label ? (
                    <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                      {label}
                    </p>
                  ) : null;
                })()}
              {wallpaper.source ? (
                <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                  {t("sourceLabel")}:{" "}
                  <a
                    href={wallpaper.source.pageUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline decoration-white/25 underline-offset-2 hover:text-white"
                  >
                    {wallpaper.source.title}
                  </a>{" "}
                  · {wallpaper.source.author} · {wallpaper.source.license}
                </p>
              ) : null}
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              {wallpaper.canOfferDownload && wallpaper.image && (
                <Link
                  href={faithfulHref ?? `/studio?style=${wallpaper.styleId}`}
                  data-create-mode={faithfulHref ? "similar" : "style"}
                  prefetch={false}
                  className="rounded-full border border-white/20 bg-white/5 px-5 py-2 text-sm font-medium text-zinc-100 backdrop-blur transition hover:border-white/35 hover:bg-white/10"
                >
                  {t(faithfulHref ? "similarWithCredits" : "styleWithCredits")}
                </Link>
              )}
            </div>
            {wallpaper.canOfferDownload && wallpaper.image && <DeviceCreationLinks artwork={wallpaper.id} />}
            {publicGalleryReference(wallpaper.id) && <Link href={`/studio?media=video&art=${wallpaper.id}`} prefetch={false} className="mt-3 inline-flex min-h-11 items-center rounded-full border border-violet-400/30 px-4 text-sm text-violet-200 hover:bg-white/10">{tLive("animate")}</Link>}
            {wallpaper.canOfferDownload && variants && variants.length > 1 && wallpaper.image ? (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-zinc-400">
                  {t("createSimilarVariants")}
                </span>
                {variants.slice(1).map((variant) => {
                  const href = buildVariantHref(variant.id);
                  return href ? (
                    <Link
                      key={variant.id}
                      data-create-mode="similar"
                      href={href}
                      className="rounded-full border border-white/15 bg-white/[0.03] px-3 py-1 text-xs font-medium text-zinc-300 transition hover:border-white/30 hover:text-white"
                    >
                      {variant.label}
                    </Link>
                  ) : null;
                })}
              </div>
            ) : null}
          </div>
        </div>

        {wallpaper.image ? (
          <WallpaperDevicePreview
            image={wallpaper.image}
            alt={description}
            gradient={wallpaper.gradient}
            nativeDevices={wallpaper.nativeDevices}
          />
        ) : null}

        {related.length > 0 && (
          <section className="mt-20 md:mt-28" aria-labelledby="related-heading">
            <h2
              id="related-heading"
              className="text-2xl font-semibold tracking-tight md:text-3xl"
            >
              {t("relatedTitle")}
            </h2>
            <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-4 md:gap-6">
              {related.map((item) => (
                <WallpaperLinkCard
                  sizes="(min-width: 1152px) 258px, (min-width: 768px) calc((100vw - 120px) / 4), calc((100vw - 64px) / 2)"
                  key={item.id}
                  wallpaper={item}
                  title={tWallpapers.has(`${item.id}.title`)
                    ? tWallpapers(`${item.id}.title`)
                    : item.title}
                  alt={tWallpapers.has(`${item.id}.alt`)
                    ? tWallpapers(`${item.id}.alt`)
                    : item.alt}
                  styleLabel={tStyles(item.styleId)}
                  reviewLabel={t("imageRestrictedShort")}
                  viewLabel={t("relatedCardAria", {
                    title: tWallpapers.has(`${item.id}.title`)
                      ? tWallpapers(`${item.id}.title`)
                      : item.title,
                  })}
                />
              ))}
            </div>
          </section>
        )}
      </main>
      <Footer />
      {ldNodes.length > 0 ? (
        <script
          type="application/ld+json"
          // Static JSON derived from validated static data — no user input.
          dangerouslySetInnerHTML={{ __html: JSON.stringify(ldNodes).replace(/</g,"\\u003c") }}
        />
      ) : null}
    </div>
  );
}

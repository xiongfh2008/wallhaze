import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { absoluteLocaleUrl, pageMetadata } from "@/lib/seo";
import { shareImages } from "@/lib/share-metadata";
import { PUBLIC_WALLPAPERS } from "@/lib/wallpapers";
import Header from "@/components/Header";
import ToolStudioCta from "@/components/ToolStudioCta";
import Footer from "@/components/Footer";
import SharePage from "@/components/SharePage";
import WallpaperResizer from "@/components/WallpaperResizer";

const path = "/wallpaper-resizer";
type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "resizer" });
  const title = t("title");
  const description = t("intro");
  const base = pageMetadata({ path, locale, title, description });
  const cover = shareImages("stillwater-night");
  return {
    ...base,
    openGraph: { ...base.openGraph, ...cover },
    twitter: { card: "summary_large_image" as const, title, description, ...cover },
  };
}

export default async function ResizerPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("resizer");
  const messages = await getMessages({ locale });
  const tShare = await getTranslations("sharing");
  const baseUrl = absoluteLocaleUrl(locale, path);
  const tGallery = await getTranslations("footer");
  const sources = PUBLIC_WALLPAPERS.flatMap((w) =>
    w.canPubliclyDisplay && w.canOfferDownload && w.image?.startsWith("/images/")
      ? [{ id: w.id, src: w.image }] : []
  );
  return (
    <div className="relative flex-1 overflow-x-clip">
      <Header />
      <main className="mx-auto max-w-5xl px-5 pb-20 pt-24 md:pt-32">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-2xl">
            <h1 className="text-3xl font-semibold tracking-tight text-balance md:text-4xl">{t("title")}</h1>
            <p className="mt-3 text-sm leading-6 text-zinc-300">{t("intro")}</p>
          </div>
          <SharePage surface="resizer" title={t("title")} label={tShare("tool")} url={baseUrl} />
        </div>
        <NextIntlClientProvider locale={locale} messages={{ resizer: messages.resizer, sharing: messages.sharing }}>
          <WallpaperResizer sources={sources} baseUrl={baseUrl} />
        </NextIntlClientProvider>
        <section className="mt-10 max-w-3xl space-y-3 text-sm leading-6 text-zinc-400">
          <h2 className="text-lg font-semibold text-white">{t("guideTitle")}</h2>
          <p>{t("guide")}</p>
          <Link href="/wallpapers" className="inline-block text-violet-300 hover:underline">{tGallery("exploreGallery")} →</Link>
        </section>
        <ToolStudioCta />
    </main>
      <Footer />
    </div>
  );
}

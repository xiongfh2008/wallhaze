import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { pageMetadata } from "@/lib/seo";
import Header from "@/components/Header";
import ToolStudioCta from "@/components/ToolStudioCta";
import Footer from "@/components/Footer";
import ColorWallpaperGenerator from "@/components/ColorWallpaperGenerator";

export type ColorMode = "gradient" | "solid";
export type ColorPageProps = { params: Promise<{ locale: string }> };
const paths = { gradient: "/gradient-wallpaper-generator", solid: "/solid-color-wallpaper-generator" } as const;
export async function colorMetadata({ params }: ColorPageProps, mode: ColorMode) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "wallpaperTools" });
  return pageMetadata({ locale, path: paths[mode], title: t(`${mode}Title`), description: t(`${mode}Intro`) });
}
export default async function ColorWallpaperPage({ params, mode }: ColorPageProps & { mode: ColorMode }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("wallpaperTools");
  const footer = await getTranslations("footer");
  const other = mode === "gradient" ? "solid" : "gradient";
  return <div className="relative flex-1 overflow-x-clip">
    <Header />
    <main className="mx-auto w-full max-w-5xl px-5 pb-20 pt-24 md:pt-32">
      <h1 className="text-3xl font-semibold md:text-4xl">{t(`${mode}Title`)}</h1>
      <p className="mb-6 mt-3 max-w-3xl text-zinc-300">{t(`${mode}Intro`)}</p>
      <ColorWallpaperGenerator mode={mode} />
      <section className="mt-10 max-w-3xl space-y-3 text-sm leading-7 text-zinc-300">
        <h2 className="text-xl font-semibold text-white">{t("guideHeading")}</h2>
        <p>{t("colorGuide")}</p><p>{t("privacyNote")}</p>
        <div className="flex flex-wrap gap-4 text-violet-300">
          <Link href="/wallpapers">{footer("exploreGallery")}</Link>
          <Link href="/wallpaper-size">{t("sizeTitle")}</Link>
          <Link href="/wallpaper-resizer">{t("resize")}</Link>
          <Link href={paths[other]}>{t(`${other}Title`)}</Link>
        </div>
      </section>
      <ToolStudioCta />
    </main><Footer />
  </div>;
}

import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { pageMetadata } from "@/lib/seo";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import WallpaperToolLinks from "@/components/WallpaperToolLinks";
import ToolStudioCta from "@/components/ToolStudioCta";

type Props = { params: Promise<{ locale: string }> };
export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "wallpaperTools" });
  return pageMetadata({ locale, path: "/wallpaper-tools", title: t("hubTitle"), description: t("hubIntro") });
}
export default async function Page({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("wallpaperTools");
  return <div className="relative flex-1 overflow-x-clip">
    <Header />
    <main className="mx-auto w-full max-w-5xl px-6 pb-20 pt-24 md:pt-32">
      <h1 className="text-3xl font-semibold md:text-4xl">{t("hubTitle")}</h1>
      <p className="mb-8 mt-3 text-zinc-300">{t("hubIntro")}</p>
      <WallpaperToolLinks heading={false} />
      <ToolStudioCta />
    </main><Footer />
  </div>;
}

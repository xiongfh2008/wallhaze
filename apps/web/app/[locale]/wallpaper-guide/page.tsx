import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { pageMetadata } from "@/lib/seo";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ToolStudioCta from "@/components/ToolStudioCta";
const guides = [
  { title: "iPhone (iOS)", key: "setupIos", source: "https://support.apple.com/en-gb/102638" },
  { title: "Google Pixel (Android)", key: "setupAndroid", source: "https://support.google.com/pixelphone/answer/7289143?hl=en" },
  { title: "Windows", key: "setupWindows", source: "https://support.microsoft.com/en-us/windows/experience/personalization/change-the-desktop-background-in-windows" },
  { title: "macOS", key: "setupMac", source: "https://support.apple.com/guide/mac-help/choose-your-desktop-picture-mchlp3013/mac" },
] as const;
type Props = { params: Promise<{ locale: string }> };
export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "wallpaperTools" });
  return pageMetadata({ locale, path: "/wallpaper-guide", title: t("setupTitle"), description: t("setupIntro") });
}
export default async function Page({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("wallpaperTools");
  return <div className="relative flex-1 overflow-x-clip"><Header />
    <main className="mx-auto w-full max-w-4xl px-6 pb-20 pt-24 md:pt-32">
      <h1 className="text-3xl font-semibold md:text-4xl">{t("setupTitle")}</h1>
      <p className="mt-3 text-zinc-300">{t("setupIntro")}</p>
      <nav className="my-6 flex flex-wrap gap-4 text-sm text-violet-300"><Link href="/wallpaper-size">{t("sizeTitle")}</Link><Link href="/wallpaper-resizer">{t("resizerTitle")}</Link><Link href="/wallpaper-tools">{t("hubTitle")}</Link></nav>
      {guides.map(guide => <section key={guide.key} className="mt-6 rounded-2xl border border-white/10 p-5">
        <h2 className="text-xl font-semibold">{guide.title}</h2><p className="mt-3 leading-7 text-zinc-300">{t(guide.key)}</p>
        <a className="mt-3 inline-block text-sm text-violet-300 underline" href={guide.source} target="_blank" rel="noopener noreferrer">{t("source")}</a>
      </section>)}
      <p className="mt-8 text-sm text-zinc-300">{t("setupTip")}</p>
      <ToolStudioCta />
    </main><Footer /></div>;
}

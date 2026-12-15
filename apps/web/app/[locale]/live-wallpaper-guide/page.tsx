import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { pageMetadata } from "@/lib/seo";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

const platforms = [
  {name:"Windows", key:"windows", source:"https://github.com/rocksdanister/lively/wiki/Video-Guide"},
  {name:"macOS", key:"mac", source:"https://support.apple.com/guide/mac-help/mchlp3013/mac"},
  {name:"Android / Samsung Galaxy", key:"android", source:"https://www.samsung.com/us/support/answer/ANS10001632/"},
  {name:"iPhone (iOS)", key:"ios", source:"https://support.apple.com/en-us/120734"},
] as const;
type Props = { params: Promise<{locale:string}> };
export async function generateMetadata({params}:Props) {
  const {locale}=await params;
  if(!hasLocale(routing.locales,locale)) return {};
  const t=await getTranslations({locale,namespace:"liveGallery"});
  return pageMetadata({locale,path:"/live-wallpaper-guide",title:t("guideTitle"),description:t("guideIntro")});
}
export default async function LiveWallpaperGuide({params}:Props) {
  const {locale}=await params;
  if(!hasLocale(routing.locales,locale)) notFound();
  setRequestLocale(locale);
  const t=await getTranslations("liveGallery");
  return <div className="relative flex-1 overflow-x-clip">
    <Header />
    <main data-page="live-guide" className="mx-auto max-w-4xl px-6 pb-24 pt-28">
      <Link href="/live-wallpapers" className="text-sm text-violet-300 hover:underline">{t("title")}</Link>
      <h1 className="mt-4 text-3xl font-semibold md:text-5xl">{t("guideTitle")}</h1>
      <p className="mt-4 text-zinc-300">{t("guideIntro")}</p>
      <nav aria-label={t("categories")} className="mt-6 flex flex-wrap gap-3">{platforms.map(p=><a key={p.key} href={"#"+p.key} className="rounded-full border border-white/20 px-4 py-2 text-sm">{p.name}</a>)}</nav>
      {platforms.map(p=><section key={p.key} id={p.key} className="mt-8 scroll-mt-24 space-y-3 rounded-2xl border border-white/10 p-5">
        <h2 className="text-xl font-semibold">{p.name}</h2>
        <p className="leading-relaxed text-zinc-300">{t(p.key)}</p>
        <a href={p.source} target="_blank" rel="noopener noreferrer" className="text-sm text-violet-300 underline">{t("source")}</a>
      </section>)}
      <p className="mt-6 text-sm text-zinc-400">{t("battery")}</p>
      <Link href="/live-wallpapers" className="mt-5 inline-flex min-h-11 items-center rounded-full bg-violet-600 px-5">{t("title")}</Link>
    </main>
    <Footer />
  </div>;
}

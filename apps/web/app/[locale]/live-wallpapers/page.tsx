import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { pageMetadata } from "@/lib/seo";
import { publicLiveWallpapers } from "@/lib/public-live-wallpapers";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import LiveVideoPlayer from "@/components/studio/LiveVideoPlayer";

type Props = { params: Promise<{ locale: string }> };
const path = "/live-wallpapers";
export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "liveGallery" });
  return pageMetadata({ locale, path, title: t("title"), description: t("intro"), noindex: !publicLiveWallpapers().length });
}
export default async function LiveGallery({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("liveGallery");
  const live = await getTranslations("liveStudio");
  const d = await getTranslations("devices");
  const items = publicLiveWallpapers();
  return <div className="relative flex-1 overflow-x-clip">
    <Header />
    <main className="mx-auto max-w-6xl px-6 pb-24 pt-28">
      <h1 className="text-3xl font-semibold tracking-tight md:text-5xl">{t("title")}</h1>
      <p className="mt-3 max-w-3xl text-zinc-300">{t("intro")}</p>
      <Link href="/wallpapers" className="mt-4 inline-block text-sm text-violet-300 hover:underline">{t("staticLink")}</Link>
      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {items.map(item => <article key={item.id} className="overflow-hidden rounded-2xl border border-white/10 bg-zinc-950">
          <div style={{aspectRatio: item.width + "/" + item.height}}>
            <LiveVideoPlayer src={item.video} poster={item.poster} durationSeconds={item.durationSeconds} label={t(item.id)} />
          </div>
          <div className="space-y-3 p-4">
            <h2 className="text-lg font-medium">{t(item.id)}</h2>
            <p className="text-xs text-zinc-400">{item.width} × {item.height} · {item.durationSeconds}s · {item.devices.map(device => d(device)).join(" / ")}</p>
            <a href={item.video} download={item.id + ".mp4"} className="inline-flex min-h-11 items-center rounded-full bg-violet-600 px-4 text-sm font-medium text-white">{live("downloadMp4")}</a>
          </div>
        </article>)}
      </div>
      <section className="mt-10 space-y-3 rounded-2xl border border-white/10 p-5 text-sm leading-relaxed text-zinc-300">
        <h2 className="text-xl font-semibold text-white">{t("setupTitle")}</h2>
        <p>{t("note")}</p>
        <p>{live("platformNote")}</p>
        <Link href="/studio?media=video" prefetch={false} className="inline-block text-violet-300 hover:underline">{t("create")}</Link>
      </section>
    </main>
    <Footer />
  </div>;
}

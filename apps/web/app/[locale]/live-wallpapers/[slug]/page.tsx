import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { videoStructuredData } from "@/lib/video-seo";
import { pageMetadata, SITE_URL, absoluteLocaleUrl } from "@/lib/seo";
import SharePage from "@/components/SharePage";
import SaveGalleryWallpaper from "@/components/SaveGalleryWallpaper";
import { getPublicLiveWallpaper, liveGroup, publicLiveWallpapers } from "@/lib/public-live-wallpapers";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import LiveGalleryTelemetry from "@/components/LiveGalleryTelemetry";
import LiveVideoPlayer from "@/components/studio/LiveVideoPlayer";

type Props = { params: Promise<{ locale: string; slug: string }> };
export function generateStaticParams() {
  return publicLiveWallpapers().map(item => ({ slug: item.id }));
}
export async function generateMetadata({ params }: Props) {
  const { locale, slug } = await params;
  const item = getPublicLiveWallpaper(slug);
  if (!hasLocale(routing.locales, locale) || !item) notFound();
  const t = await getTranslations({ locale, namespace: "liveGallery" });
  const meta = pageMetadata({ locale, path: "/live-wallpapers/" + slug, title: t("detailTitle", {name:t(slug)}), description: t("detailDescription", {name:t(slug), width:item.width, height:item.height}) });
  return { ...meta, openGraph: { ...meta.openGraph, images: [{url:SITE_URL + item.poster, width:item.width, height:item.height, alt:t(slug)}] } };
}
export default async function LiveWallpaperDetail({ params }: Props) {
  const { locale, slug } = await params;
  const item = getPublicLiveWallpaper(slug);
  if (!hasLocale(routing.locales, locale) || !item) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("liveGallery");
  const live = await getTranslations("liveStudio");
  const d = await getTranslations("devices");
  const related = publicLiveWallpapers().filter(x => x.id !== slug).sort((a,b) => Number(liveGroup(b.id) === liveGroup(slug)) - Number(liveGroup(a.id) === liveGroup(slug))).slice(0,3);
  return <div className="relative flex-1 overflow-x-clip">
    <Header />
    <main data-page="live-detail" className="mx-auto max-w-5xl px-6 pb-24 pt-28">
      <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(videoStructuredData(item,locale,{name:t("detailTitle",{name:t(slug)}),description:t("detailDescription",{name:t(slug),width:item.width,height:item.height})})).replace(/</g,"\\u003c")}} />
      <LiveGalleryTelemetry detailId={item.id} />
      <Link href="/live-wallpapers" className="text-sm text-violet-300 hover:underline">{t("title")}</Link>
      <h1 className="mt-4 text-3xl font-semibold md:text-5xl">{t("detailTitle",{name:t(slug)})}</h1>
      <p className="mt-3 text-zinc-300">{t("detailDescription",{name:t(slug),width:item.width,height:item.height})}</p>
      <div className="mt-6 overflow-hidden rounded-2xl border border-white/10" style={{aspectRatio:item.width + "/" + item.height}}>
        <LiveVideoPlayer src={item.video} poster={item.poster} durationSeconds={item.durationSeconds} label={t(slug)} publicGallery={{id:item.id,surface:"detail"}} />
      </div>
      <p className="mt-3 text-sm text-zinc-400">{item.width} × {item.height} · {item.durationSeconds}s · {item.devices.map(device=>d(device)).join(" / ")} · MP4</p>
      <div className="mt-5 flex flex-wrap gap-3">
        <a href={item.video} data-live-action="download" data-live-id={item.id} download={item.id + ".mp4"} className="inline-flex min-h-11 items-center rounded-full bg-violet-600 px-5 font-medium">{live("downloadMp4")}</a>
        <Link href="/live-wallpaper-guide" className="inline-flex min-h-11 items-center rounded-full border border-white/20 px-5">{t("guideTitle")}</Link>
        <Link href={`/studio?media=video&style=${item.styleId}`} data-live-action="create" data-live-id={item.id} prefetch={false} className="inline-flex min-h-11 items-center rounded-full border border-violet-400/30 px-5 text-violet-200">{t("create")}</Link>
        <SaveGalleryWallpaper id={item.id} media="video" />
        <SharePage title={t(slug)} surface="detail" wallpaperId={item.id} mediaType="video" url={absoluteLocaleUrl(locale, `/live-wallpapers/${item.id}`)} />
      </div>
      <p className="mt-5 text-sm text-zinc-400">{t("note")} {live("platformNote")}</p>
      <section className="mt-10 border-t border-white/10 pt-6">
        <h2 className="text-xl font-semibold">{t("related")}</h2>
        <ul className="mt-4 grid gap-4 sm:grid-cols-3">{related.map(x=><li key={x.id}><Link href={`/live-wallpapers/${x.id}`} className="block overflow-hidden rounded-xl border border-white/10">
          {/* eslint-disable-next-line @next/next/no-img-element -- local audited video poster */}
          <img src={x.poster} width={x.width} height={x.height} alt="" loading="lazy" className="aspect-video w-full object-cover" />
          <span className="block p-3 text-sm">{t(x.id)}</span>
        </Link></li>)}</ul>
      </section>
    </main>
    <Footer />
  </div>;
}

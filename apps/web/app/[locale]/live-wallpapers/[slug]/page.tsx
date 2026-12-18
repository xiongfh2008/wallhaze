import GalleryReturn from "@/components/gallery/GalleryReturn";
import { Glyph, LiveFacts, LiveSetup } from "../LiveMedia";
import LiveDownloadLink from "@/components/LiveDownloadLink";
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
import FullscreenPreview from "@/components/FullscreenPreview";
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
  const related = publicLiveWallpapers().filter(x => x.id !== slug).sort((a,b) => Number(liveGroup(b.id) === liveGroup(slug)) - Number(liveGroup(a.id) === liveGroup(slug))).slice(0,3);
  return <div className="relative flex-1 overflow-x-clip">
    <Header />
    <main data-page="live-detail" className="mx-auto max-w-6xl px-4 pb-20 pt-20 sm:px-6 sm:pt-24">
      <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(videoStructuredData(item,locale,{name:t("detailTitle",{name:t(slug)}),description:t("detailDescription",{name:t(slug),width:item.width,height:item.height})})).replace(/</g,"\\u003c")}} />
      <LiveGalleryTelemetry detailId={item.id} />
      <GalleryReturn live id={item.id} className="mb-3 inline-flex min-h-11 items-center gap-2 text-sm text-violet-300 hover:text-violet-100">
        <Glyph name="back" />{t("title")}
      </GalleryReturn>
      <h1 className="mb-5 text-balance text-2xl font-semibold tracking-tight sm:text-4xl">{t("detailTitle", { name: t(slug) })}</h1>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(20rem,1fr)] lg:gap-8">
        <div className="overflow-hidden rounded-2xl border border-white/10" style={{ aspectRatio: item.width + "/" + item.height }}>
          <FullscreenPreview>
            <LiveVideoPlayer src={item.video} poster={item.poster} durationSeconds={item.durationSeconds}
              label={t(slug)} publicGallery={{ id: item.id, surface: "detail" }} />
          </FullscreenPreview>
        </div>
        <div className="space-y-4 lg:rounded-2xl lg:border lg:border-white/10 lg:bg-[#100e16] lg:p-5">
          <LiveFacts item={item} locale={locale} />
          <LiveDownloadLink id={item.id} video={item.video} surface="detail" />
          <div className="flex flex-wrap items-start gap-3">
            <SaveGalleryWallpaper id={item.id} media="video" />
            <SharePage title={t(slug)} surface="detail" wallpaperId={item.id} mediaType="video" url={absoluteLocaleUrl(locale, `/live-wallpapers/${item.id}`)} />
          </div>
          <p className="border-t border-white/10 pt-4 text-sm leading-relaxed text-zinc-300">{t("detailDescription", { name: t(slug), width: item.width, height: item.height })}</p>
          <div className="flex flex-col items-start text-sm">
            <Link href="/live-wallpaper-guide" prefetch={false} className="inline-flex min-h-11 items-center gap-2 text-zinc-300 hover:text-white"><Glyph name="guide" />{t("guideTitle")}</Link>
            <Link href={`/studio?media=video&demo=${item.id}&style=${item.styleId}`} data-live-action="create" data-live-id={item.id} prefetch={false} className="inline-flex min-h-11 items-center gap-2 text-violet-300 hover:text-violet-100">
              <Glyph name="spark" />{t("create")}
            </Link>
          </div>
        </div>
      </div>
      <section className="mt-10">
        <h2 className="text-xl font-semibold">{t("related")}</h2>
        <ul className="mt-4 grid gap-5 sm:grid-cols-3">{related.map(x =>
          <li key={x.id}>
            <Link href={`/live-wallpapers/${x.id}`} prefetch={false} className="group block hover:text-violet-200">
              {/* eslint-disable-next-line @next/next/no-img-element -- local audited video poster */}
              <img src={x.poster} width={x.width} height={x.height} alt="" loading="lazy" className="w-full rounded-xl border border-white/10 group-hover:border-violet-300/60" />
              <span className="mt-2 flex items-center gap-1.5 font-medium">{t(x.id)} <Glyph name="arrow" className="size-3.5 text-zinc-400" /></span>
            </Link>
          </li>)}</ul>
      </section>
      <LiveSetup />
    </main>
    <Footer />
  </div>;
}

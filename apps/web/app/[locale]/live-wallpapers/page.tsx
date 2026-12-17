import LiveGalleryGrid from "@/components/LiveGalleryGrid";
import SaveGalleryWallpaper from "@/components/SaveGalleryWallpaper";
import { Glyph, LiveFacts, LiveSetup } from "./LiveMedia";
import LiveDownloadLink from "@/components/LiveDownloadLink";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { pageMetadata } from "@/lib/seo";
import { publicLiveWallpapers, LIVE_GROUPS, liveGroup } from "@/lib/public-live-wallpapers";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import LiveGalleryTelemetry from "@/components/LiveGalleryTelemetry";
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
  const items = publicLiveWallpapers();
  const feature = items.find(item => item.id === "dragon-realm") ?? items[0];
  const groups = LIVE_GROUPS.filter(group => items.some(item => liveGroup(item.id) === group));
  const cards = items.map(item => ({
    id: item.id,
    group: liveGroup(item.id),
    content: (
      <article className="h-full overflow-hidden rounded-2xl border border-white/10 bg-[#100e16] transition-colors hover:border-violet-300/40 focus-within:border-violet-300/60">
        <div className="relative" style={{ aspectRatio: item.width + "/" + item.height }}>
          <LiveVideoPlayer src={item.video} poster={item.poster} durationSeconds={item.durationSeconds}
            label={t(item.id)} publicGallery={{ id: item.id, surface: "gallery" }} />
          <SaveGalleryWallpaper id={item.id} media="video" compactLabel={t(item.id)} />
        </div>
        <div className="flex items-center justify-between gap-2 p-3 sm:p-3.5">
          <div className="min-w-0 space-y-1.5 [overflow-wrap:anywhere]">
            <h2 className="text-[15px] font-semibold leading-tight">
              <Link href={`/live-wallpapers/${item.id}`} prefetch={false} className="inline-flex items-center gap-1.5 hover:text-violet-200">
                {t(item.id)} <Glyph name="arrow" className="size-3.5 text-zinc-400" />
              </Link>
            </h2>
            <LiveFacts item={item} locale={locale} />
          </div>
          <LiveDownloadLink id={item.id} video={item.video} surface="gallery" />
        </div>
      </article>
    ),
  }));

  return <div className="relative flex-1 overflow-x-clip">
    <Header />
    <main data-page="live-gallery" className="mx-auto max-w-6xl px-4 pb-20 pt-16 sm:px-6 sm:pt-20">
      <LiveGalleryTelemetry />
      <div className="relative isolate mb-1 flex min-h-48 items-center py-7 sm:min-h-60 sm:py-10">
        {feature && <>
          <div aria-hidden="true" className="pointer-events-none absolute -inset-y-5 -right-24 -z-10 w-[110%] overflow-hidden sm:w-[76%]">
            {/* eslint-disable-next-line @next/next/no-img-element -- reuse the exact audited poster URL already used on the card */}
            <img src={feature.poster} alt="" width={feature.width} height={feature.height} fetchPriority="high"
              className="h-full w-full object-cover object-[50%_38%] opacity-40 [mask-image:linear-gradient(90deg,transparent,black_60%,transparent_100%)] sm:opacity-100 sm:[mask-image:linear-gradient(90deg,transparent,black_42%,black_77%,transparent)]" />
            <div className="absolute inset-0 bg-[linear-gradient(180deg,#050308,transparent_25%,transparent_58%,#050308_98%)]" />
          </div>
          <Link href={`/live-wallpapers/${feature.id}`} prefetch={false}
            className="absolute bottom-6 right-0 hidden min-h-11 items-center gap-2 text-sm font-medium text-zinc-200 hover:text-violet-200 sm:inline-flex">
            {t(feature.id)} <Glyph name="arrow" />
          </Link>
        </>}
        <div className="w-full sm:max-w-[57%]">
          <h1 className="text-balance text-[1.75rem] min-[380px]:text-[2rem] font-semibold leading-[1.12] tracking-tight sm:text-4xl lg:text-5xl">{t("title")}</h1>
          <p className="mt-3 max-w-[24rem] text-balance text-sm leading-relaxed text-zinc-200 sm:text-base">{t("summary")}</p>
          <div className="mt-2 flex flex-wrap gap-x-5 text-sm">
            <Link href="/live-wallpaper-guide" prefetch={false} className="inline-flex min-h-11 items-center gap-2 text-violet-300 hover:text-violet-100">
              <Glyph name="guide" />{t("guideTitle")}
            </Link>
            <Link href="/wallpapers" prefetch={false} className="hidden min-h-11 items-center gap-2 text-zinc-300 hover:text-white min-[380px]:inline-flex">
              <Glyph name="image" />{t("staticLink")}
            </Link>
          </div>
        </div>
      </div>
      {items.length ? <LiveGalleryGrid cards={cards} groups={groups} /> : <p>{t("empty")}</p>}
      <Link href="/wallpapers" prefetch={false} className="mt-5 inline-flex min-h-11 items-center gap-2 text-sm text-zinc-300 min-[380px]:hidden">
        <Glyph name="image" />{t("staticLink")}
      </Link>
      <LiveSetup />
      <Link href="/studio?media=video" data-live-action="create" prefetch={false} className="mt-5 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-violet-300 hover:text-violet-100">
        <Glyph name="spark" className="size-5" />{t("create")} <Glyph name="arrow" />
      </Link>
    </main>
    <Footer />
  </div>;
}

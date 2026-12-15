import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { publicLiveWallpapers } from "@/lib/public-live-wallpapers";

/** Rights-gated, server-rendered discovery. Only lazy poster images;
 * no autoplay, video data transfer or new AI calls on the homepage.
 */
export default function FeaturedLiveWallpapers(){
  const t=useTranslations("liveGallery");
  const items=publicLiveWallpapers();
  if(!items.length)return null;
  const featured=items.slice(0,3);
  return <section id="featured-live" className="mx-auto max-w-6xl px-6 py-12" aria-labelledby="featured-live-title">
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-2xl">
        <h2 id="featured-live-title" className="text-2xl font-semibold tracking-tight md:text-3xl">{t("title")}</h2>
        <p className="mt-2 text-sm leading-relaxed text-zinc-400">{t("intro")}</p>
      </div>
      <Link href="/live-wallpapers" prefetch={false} className="rounded-full border border-violet-400/30 px-4 py-2 text-sm font-medium text-violet-200 hover:bg-violet-500/10">{t("browseAll",{count:items.length})}</Link>
    </div>
    <div className="grid gap-4 sm:grid-cols-3">{featured.map(item=><Link key={item.id} href={`/live-wallpapers/${item.id}`} prefetch={false} className="group overflow-hidden rounded-2xl border border-white/10 bg-zinc-950 hover:border-violet-400/40 focus-visible:ring-2 focus-visible:ring-violet-400">
      <div className="relative overflow-hidden" style={{aspectRatio:item.width+"/"+item.height}}>
        {/* eslint-disable-next-line @next/next/no-img-element -- small existing audited local video posters */}
        <img src={item.poster} alt="" width={item.width} height={item.height} loading="lazy" decoding="async" className="h-full w-full object-cover" />
        <span aria-hidden className="absolute inset-0 grid place-items-center"><span className="grid h-11 w-11 place-items-center rounded-full bg-black/65 text-white">&#9654;</span></span>
      </div>
      <div className="p-3"><h3 className="font-medium">{t(item.id)}</h3><p className="mt-1 text-xs text-zinc-400">{item.width} × {item.height} · MP4 · {item.durationSeconds}s</p></div>
    </Link>)}</div>
    <Link href="/live-wallpaper-guide" prefetch={false} className="mt-4 inline-block text-sm text-violet-300 hover:underline">{t("guideTitle")}</Link>
  </section>;
}

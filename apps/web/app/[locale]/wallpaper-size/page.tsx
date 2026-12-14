import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { pageMetadata } from "@/lib/seo";
import { WALLPAPER_PRESETS, resizerHref } from "@/lib/wallpaper-presets";
import Header from "@/components/Header";
import { DEVICE_WALLPAPER_SIZES } from "@/lib/device-wallpaper-sizes";
import ToolStudioCta from "@/components/ToolStudioCta";
import Footer from "@/components/Footer";
import WallpaperScreenEstimate from "@/components/WallpaperScreenEstimate";

type Props = { params: Promise<{ locale: string }> };
export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "wallpaperTools" });
  return pageMetadata({ locale, path: "/wallpaper-size", title: t("sizeTitle"), description: t("sizeIntro") });
}
export default async function Page({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("wallpaperTools");
  const d = await getTranslations("devices");
  const c = await getTranslations("footer");
  return <div className="relative flex-1 overflow-x-clip">
    <Header />
    <main className="mx-auto w-full max-w-5xl px-5 pb-20 pt-24 md:pt-32">
      <h1 className="text-3xl font-semibold md:text-4xl">{t("sizeTitle")}</h1>
      <p className="mt-3 max-w-3xl text-zinc-300">{t("sizeIntro")}</p>
      <WallpaperScreenEstimate />
      <section aria-labelledby="size-presets">
        <h2 id="size-presets" className="mb-3 text-xl font-semibold">{t("presetHeading")}</h2>
        <p className="mb-4 text-sm text-zinc-400">{t("presetNote")}</p>
        <div className="overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full text-left text-sm"><thead className="bg-white/5"><tr>
            <th className="p-3">{t("device")}</th><th className="p-3">{t("resolution")}</th><th className="p-3">{t("resize")}</th>
          </tr></thead><tbody>
            {WALLPAPER_PRESETS.map(p => <tr className="border-t border-white/10" key={`${p.width}x${p.height}`}>
              <td className="p-3">{d(p.device)}</td><td className="p-3 tabular-nums">{p.width} × {p.height}</td>
              <td className="p-3"><Link className="text-violet-300 underline" href={resizerHref(p)}>{t("resize")}</Link></td>
            </tr>)}
          </tbody></table>
        </div>
      </section>
      <section className="mt-10" aria-labelledby="model-sizes">
        <h2 id="model-sizes" className="text-xl font-semibold">{t("modelHeading")}</h2>
        <p className="my-3 text-sm text-zinc-400">{t("modelNote")}</p>
        <div className="overflow-x-auto rounded-xl border border-white/10"><table className="w-full text-left text-sm">
          <thead className="bg-white/5"><tr><th className="p-3">{t("device")}</th><th className="p-3">{t("resolution")}</th><th className="p-3">{t("source")}</th><th className="p-3">{t("resize")}</th></tr></thead>
          <tbody>{DEVICE_WALLPAPER_SIZES.map(model => <tr key={model.model} className="border-t border-white/10">
            <td className="p-3">{model.model}</td><td className="p-3 tabular-nums">{model.width} × {model.height}</td>
            <td className="p-3"><a href={model.source} className="text-violet-300 underline" rel="noopener noreferrer" target="_blank">{t("source")}</a></td>
            <td className="p-3"><Link className="text-violet-300 underline" href={resizerHref(model)}>{t("resize")}</Link></td>
          </tr>)}</tbody></table></div>
      </section>
      <section className="mt-10 max-w-3xl space-y-3 text-sm leading-7 text-zinc-300">
        <h2 className="text-xl font-semibold text-white">{t("guideHeading")}</h2>
        <p>{t("sizeGuide")}</p><p>{t("privacyNote")}</p>
        <div className="flex flex-wrap gap-4 text-violet-300">
          <Link href="/wallpapers">{c("exploreGallery")}</Link><Link href="/wallpaper-resizer">{t("resize")}</Link><Link href="/wallpaper-guide">{t("setupTitle")}</Link>
        </div>
      </section>
      <ToolStudioCta />
    </main>
    <Footer />
  </div>;
}

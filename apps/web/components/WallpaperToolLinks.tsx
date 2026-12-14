import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
const tools = [
  { path: "/wallpaper-resizer", title: "resizerTitle", intro: "resizerIntro" },
  { path: "/wallpaper-size", title: "sizeTitle", intro: "sizeIntro" },
  { path: "/gradient-wallpaper-generator", title: "gradientTitle", intro: "gradientIntro" },
  { path: "/solid-color-wallpaper-generator", title: "solidTitle", intro: "solidIntro" },
] as const;
export default function WallpaperToolLinks({ heading = true }: { heading?: boolean }) {
  const t = useTranslations("wallpaperTools");
  return <div className="space-y-4">
    {heading && <><h2 className="text-2xl font-semibold">{t("hubTitle")}</h2><p className="text-sm text-zinc-400">{t("hubIntro")}</p></>}
    <ul className="grid gap-3 sm:grid-cols-2">
      {tools.map(tool => <li key={tool.path}><Link href={tool.path} prefetch={false} className="block h-full rounded-2xl border border-white/10 bg-white/[0.03] p-5 hover:border-violet-400/50">
        <p className="font-semibold text-white">{t(tool.title)}</p><p className="mt-2 text-sm text-zinc-400">{t(tool.intro)}</p>
        <span className="mt-3 inline-block text-sm text-violet-300">{t("openTool")} →</span>
      </Link></li>)}
    </ul>
    <Link href="/wallpaper-guide" className="inline-block text-sm text-violet-300 hover:underline">{t("setupTitle")} →</Link>
  </div>;
}

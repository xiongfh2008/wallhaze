import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { LiveDemo } from "@/lib/live-demos";
import { MEDIA_RIGHTS } from "@/lib/media-rights";

const paths = {
  arrow: "M6 18 18 6M6 6h12v12",
  back: "M20 12H4m7-7-7 7 7 7",
  guide: "M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1Zm0 0v14",
  image: "M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2Zm-2 12 5-5 5 5 3-3 5 5M15 8h.1",
  monitor: "M4 4h16q2 0 2 2v10q0 1-2 1H4q-2 0-2-1V6q0-2 2-2Zm8 13v4m-4 0h8",
  spark: "M10 3q0 9 8 10-8 1-8 9-1-8-8-9 7-1 8-10Zm9-1v6m-3-3h6",
};

export function Glyph({ name, className = "size-4" }: { name: keyof typeof paths; className?: string }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" className={`shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}

// Display only the verified file's size. No request for the video or a HEAD probe.
export async function LiveFacts({ item, locale }: { item: LiveDemo; locale: string }) {
  const d = await getTranslations("devices");
  const bytes = MEDIA_RIGHTS.find(record => record.path === item.video)?.bytes;
  return (
    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs tabular-nums text-zinc-400">
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap" title={item.devices.map(device => d(device)).join(" / ")}>
        <Glyph name="monitor" />
        <span className="sr-only">{item.devices.map(device => d(device)).join(" / ")}</span>
        {item.width} × {item.height}
      </span>
      {bytes && bytes > 0 ? <span className="whitespace-nowrap">· {new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(bytes / 1_000_000)} MB</span> : null}
    </div>
  );
}

export async function LiveSetup() {
  const t = await getTranslations("liveGallery");
  return (
    <section className="mt-12 border-t border-white/10 pt-7">
      <h2 className="text-xl font-semibold">{t("setupTitle")}</h2>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-zinc-400">{t("setupHint")}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {([["windows", "Windows"], ["mac", "macOS"], ["android", "Android"], ["ios", "iPhone"]] as const).map(([key, platform]) =>
          <Link key={key} href={`/live-wallpaper-guide#${key}`} prefetch={false} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/10 px-3 text-sm text-zinc-200 hover:border-violet-300/60 hover:text-violet-200">
            {platform} <Glyph name="arrow" className="size-3 text-violet-300" />
          </Link>)}
      </div>
    </section>
  );
}

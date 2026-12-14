"use client";
import { trackGalleryEvent } from "@/lib/gallery-events";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
export default function ToolStudioCta() {
  const t = useTranslations("wallpaperTools");
  return <section className="mt-10 rounded-2xl border border-violet-400/20 bg-violet-500/5 p-5 md:p-6">
    <h2 className="text-xl font-semibold">{t("studioTitle")}</h2>
    <p className="mt-2 text-sm text-zinc-300">{t("studioIntro")}</p>
    <div className="mt-4 flex flex-wrap items-center gap-4">
      <Link href="/studio" prefetch={false} onClick={() => trackGalleryEvent("tool_studio_click", { surface: "tools" })} className="rounded-full bg-violet-600 px-5 py-3 text-sm font-semibold text-white">{t("studioAction")}</Link>
    </div>
  </section>;
}

"use client";
import { trackGalleryEvent } from "@/lib/gallery-events";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { readCreditsDraft, readVideoCreditsDraft } from "@/lib/studio/credits-resume";

export default function ResumeStudioLink() {
  const t = useTranslations("wallet");
  const [mode, setMode] = useState<"image" | "video" | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser storage is only available after hydration
    try { setMode(readVideoCreditsDraft(window.sessionStorage) ? "video" : readCreditsDraft(window.sessionStorage) ? "image" : null); } catch { /* unavailable */ }
  }, []);
  if (!mode) return null;
  return <aside className="mt-6 rounded-2xl border border-violet-400/25 p-4">
    <Link href={mode === "video" ? "/studio?media=video&resume=credits" : "/studio?resume=credits"} prefetch={false} onClick={() => trackGalleryEvent("studio_resume_click",{surface:"credits",media_type:mode})} className="font-medium text-violet-200 hover:underline">{t("resumeStudio")}</Link>
    <p className="mt-2 text-xs text-zinc-400">{t("resumeStudioNote")}</p>
  </aside>;
}

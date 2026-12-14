"use client";

import { useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { CHOICE_EVENT, CHOICE_KEY } from "@/lib/analytics-consent";
import { Link } from "@/i18n/navigation";

function read() {
  try { return localStorage.getItem(CHOICE_KEY) === "yes"; }
  catch { return false; }
}
function subscribe(update: () => void) {
  window.addEventListener("storage", update);
  window.addEventListener(CHOICE_EVENT, update);
  return () => {
    window.removeEventListener("storage", update);
    window.removeEventListener(CHOICE_EVENT, update);
  };
}

export default function AnalyticsChoice() {
  const t = useTranslations("footer");
  const enabled = useSyncExternalStore(subscribe, read, () => false);
  const [failed, setFailed] = useState(false);
  function change(checked: boolean) {
    try {
      if (checked) localStorage.setItem(CHOICE_KEY, "yes");
      else localStorage.removeItem(CHOICE_KEY);
      window.dispatchEvent(new Event(CHOICE_EVENT));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }
  return (
    <div className="mt-8 max-w-3xl text-xs leading-5 text-zinc-400">
      <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-zinc-200">
        <input data-analytics-choice type="checkbox" checked={enabled} className="size-4 accent-violet-400"
          onChange={(e) => change(e.currentTarget.checked)} aria-describedby="analytics-explanation" />
        {t("analytics")}
      </label>
      <p id="analytics-explanation">{t("analyticsHint")}{" "}
        <Link href="/privacy#cookies" className="underline underline-offset-2">{t("privacy")}</Link>
      </p>
      {failed && <p role="alert" className="text-amber-200">{t("analyticsError")}</p>}
    </div>
  );
}

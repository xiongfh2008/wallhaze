"use client";

import { useState } from "react";
import { DownloadIcon, SpinnerIcon } from "@/components/icons";
import { useHydrated } from "@/components/useHydrated";
import { useTranslations } from "next-intl";
import { downloadWallpaper } from "@/lib/wallpaper-downloads";

export default function LiveDownloadLink({ id, video, surface }: {
  id: string; video: string; surface: "gallery" | "detail";
}) {
  const ready = useHydrated();
  const label = useTranslations("liveStudio");
  const t = useTranslations("downloads");
  const [status, setStatus] = useState<"busy" | "started" | "failed" | "opened" | null>(null);
  const style = `inline-flex items-center justify-center rounded-xl font-semibold transition-colors focus-visible:outline-violet-300 aria-disabled:pointer-events-none aria-disabled:opacity-60 ${surface === "detail"
    ? "w-full min-h-12 gap-2 bg-violet-600 px-3 text-sm text-white hover:bg-violet-500"
    : "min-h-11 gap-1.5 whitespace-nowrap border border-violet-300/20 px-2.5 text-[13px] bg-violet-400/15 text-violet-200 hover:bg-violet-400/30 hover:text-white"}`;
  return (
    <span className={surface === "detail" ? "relative block" : "relative inline-flex shrink-0 flex-col items-start"}>
      <a aria-hidden={!ready} href={ready ? video : undefined} download={id + ".mp4"} data-download-ready={ready} aria-disabled={!ready || status === "busy"}
        className={ready ? style : style + " invisible"}
        onClick={async event => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          if (!ready || status === "busy") return;
          setStatus("busy");
          const outcome = await downloadWallpaper("video", id, surface);
          setStatus(outcome === "downloaded" ? "started" : outcome);
        }}>
        {status === "busy" ? <SpinnerIcon className="size-4" /> : <DownloadIcon className="size-4" />}
        {label("downloadMp4")}
      </a>
      <noscript><a href={video} download={id + ".mp4"} className={style + " absolute inset-0"}>{label("downloadMp4")}</a></noscript>
      <span role="status" className="mt-1 block max-w-40 text-xs text-zinc-300 empty:hidden">{status && t(status)}</span>
    </span>
  );
}

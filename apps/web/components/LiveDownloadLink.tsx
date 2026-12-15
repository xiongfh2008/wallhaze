"use client";

import { useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { downloadWallpaper } from "@/lib/wallpaper-downloads";

// Keep the native fallback for browsers without scripts. An enhanced
// download can only persist a result after the listener has mounted.
const subscribe = () => () => {};
const client = () => true;
const server = () => false;

export default function LiveDownloadLink({ id, video, surface }: {
  id: string; video: string; surface: "gallery" | "detail";
}) {
  const ready = useSyncExternalStore(subscribe, client, server);
  const label = useTranslations("liveStudio");
  const t = useTranslations("downloads");
  const [status, setStatus] = useState<"busy" | "started" | "failed" | "opened" | null>(null);
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <a href={ready ? video : undefined} download={id + ".mp4"} data-download-ready={ready} aria-disabled={!ready || status === "busy"}
        className="inline-flex min-h-11 items-center rounded-full bg-violet-600 px-4 text-sm font-medium text-white hover:bg-violet-500 aria-disabled:opacity-60 aria-disabled:pointer-events-none"
        onClick={async event => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          if (!ready || status === "busy") return;
          setStatus("busy");
          const outcome = await downloadWallpaper("video", id, surface);
          setStatus(outcome === "downloaded" ? "started" : outcome);
        }}>{label("downloadMp4")}</a>
      <noscript><a href={video} download={id + ".mp4"}>{label("downloadMp4")}</a></noscript>
      <span role="status" className="text-xs text-zinc-300">{status && t(status)}</span>
    </span>
  );
}

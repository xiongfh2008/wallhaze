"use client";
import { useEffect, useRef } from "react";
import { trackGalleryEvent } from "@/lib/gallery-events";

/** Public catalog actions only. Native download clicks are not completed saves. */
export default function LiveGalleryTelemetry({detailId}: {detailId?: string}) {
  const viewed = useRef<string | null>(null);
  useEffect(() => {
    const surface = detailId ? "detail" : "gallery";
    if (detailId && viewed.current !== detailId) {
      viewed.current = detailId;
      trackGalleryEvent("live_detail_view",{surface,wallpaper_id:detailId,media_type:"video"});
    }
    const click = (e: MouseEvent) => {
      if (!(e.target instanceof Element)) return;
      const a=e.target.closest<HTMLAnchorElement>("a[data-live-action]");
      if (!a) return;
      const id=a.dataset.liveId;
      if (id && !/^[a-z0-9-]{1,80}$/.test(id)) return;
      const fields={surface,media_type:"video" as const,...(id?{wallpaper_id:id}:{})} as const;
      if (a.dataset.liveAction==="download") trackGalleryEvent("live_download_click",fields);
      if (a.dataset.liveAction==="create") trackGalleryEvent("live_create_click",fields);
    };
    document.addEventListener("click",click,true);
    return ()=>document.removeEventListener("click",click,true);
  },[detailId]);
  return null;
}

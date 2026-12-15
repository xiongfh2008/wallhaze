"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { downloadImage, timestampedBaseName } from "@/lib/download";
import type { DeviceCategory } from "@/lib/media";
import { apiRequest } from "@/lib/api/client";
import { Link } from "@/i18n/navigation";
import { trackDownloadResult, trackGalleryEvent } from "@/lib/gallery-events";
import Button from "./ui/Button";
import ToastStack, { type ToastItem } from "./ui/Toast";

interface WallpaperDownloadButtonProps {
  /** Stable preset id — the only thing used in the file name. */
  wallpaperId: string;
  dimensions?: string;
  create?: { href: string; mode: "similar" | "style" };
  related?: { id: string; title: string; thumb: string }[];
  device?: DeviceCategory;
  /** Localized title for the saved-toast copy. */
  title: string;
  /** Image URL to download. Never exposed as a file name. */
  image: string;
  variant?: "primary" | "secondary";
  className?: string;
}

let nextToastId = 0;

/**
 * Detail-page download control. Free, no sign-in, no AI call: the shared
 * helper fetches the image as a Blob (via the API image proxy when
 * configured) and names the file from the preset id + timestamp — the
 * server path and the remote URL never leak into the file name.
 */
export default function WallpaperDownloadButton({
  wallpaperId,
  dimensions,
  create,
  related,
  device,
  title,
  image,
  variant = "primary",
  className = "",
}: WallpaperDownloadButtonProps) {
  const t = useTranslations("detail");
  const tCommon = useTranslations("common");
  const tUi = useTranslations("ui");
  const [downloading, setDownloading] = useState(false);
  const [ready, setReady] = useState(false);
  // The SSR button has no click handler until hydration. Do not offer an
  // actionable control until the client can actually start a download.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser hydration readiness
    setReady(true);
  }, []);
  const [toasts, setToasts] = useState<readonly ToastItem[]>([]);

  const [started, setStarted] = useState(false);
  const [price, setPrice] = useState<number | null>(null);

  // Ask only after the original is handed to the browser. A missing or
  // paused service must not interfere with the free download or show a price.
  useEffect(() => {
    if (!started || !device) return;
    const controller = new AbortController();
    apiRequest<{
      creditsPerGeneration: number; generationMode?: string; studioPublic?: boolean; paused?: boolean;
    }>("/v1/credits/pricing", { signal: controller.signal, timeoutMs: 4500 }).then((result) => {
      if (controller.signal.aborted || !result.ok || !result.data) return;
      const { creditsPerGeneration, studioPublic, generationMode, paused } = result.data;
      if (studioPublic && !paused && generationMode === "live"
          && Number.isSafeInteger(creditsPerGeneration) && creditsPerGeneration > 0) {
        setPrice(creditsPerGeneration);
      }
    });
    return () => controller.abort();
  }, [started, device]);

  const viewed = useRef<string | null>(null);
  useEffect(() => {
    if (!device) return; // Community downloads use a different asset registry.
    const fields = { wallpaper_id: wallpaperId, device, surface: "detail" } as const;
    if (viewed.current !== wallpaperId) {
      viewed.current = wallpaperId;
      trackGalleryEvent("wallpaper_view", fields);
    }
    const onCreate = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;
      const mode = event.target.closest<HTMLElement>("a[data-create-mode]")?.dataset.createMode;
      const click = { ...fields, after_download: started };
      if (mode === "similar") trackGalleryEvent("create_similar_click", click);
      if (mode === "style") trackGalleryEvent("create_style_click", click);
    };
    document.addEventListener("click", onCreate, true);
    return () => document.removeEventListener("click", onCreate, true);
  }, [device, wallpaperId, started]);

  const dismissToast = (id: number) =>
    setToasts((current) => current.filter((toast) => toast.id !== id));

  const handleDownload = async () => {
    if (!ready || downloading) return;
    const fields = { wallpaper_id: wallpaperId, device, surface: "detail" } as const;
    if (device) trackGalleryEvent("download_click", fields);
    setDownloading(true);
    try {
      const outcome = await downloadImage({
        url: image,
        baseName: timestampedBaseName(`wallhaze-${wallpaperId}`),
      });
      if (device) trackDownloadResult(outcome, fields);
      if (outcome === "downloaded") {
        if (device) setStarted(true);
        setToasts((current) => [
          ...current,
          {
            id: ++nextToastId,
            message: t("downloadSaved", { title }),
            tone: "success",
          },
        ]);
      } else if (outcome === "opened") {
        setToasts((current) => [
          ...current,
          { id: ++nextToastId, message: tCommon("downloadOpened"), tone: "warning" },
        ]);
      } else {
        setToasts((current) => [
          ...current,
          { id: ++nextToastId, message: tCommon("downloadFailed"), tone: "error" },
        ]);
      }
    } catch {
      if (device) trackDownloadResult("failed", fields);
      // downloadImage never rejects by design; any surprise failure still
      // gets an honest error toast instead of an unhandled rejection.
      setToasts((current) => [
        ...current,
        { id: ++nextToastId, message: tCommon("downloadFailed"), tone: "error" },
      ]);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className={className}>
      <Button
        variant={variant}
        onClick={handleDownload}
        disabled={!ready}
        loading={downloading}
        aria-label={downloading ? t("downloading") : undefined}
      >
        {downloading ? t("downloading") : dimensions
          ? `${t("original")} · ${dimensions}`
          : t("download")}
      </Button>
      <ToastStack
        toasts={toasts}
        onDismiss={dismissToast}
        dismissLabel={tUi("dismiss")}
        className="mt-3"
      />
      {started && (
        <aside className="mt-3 rounded-2xl border border-violet-300/15 bg-violet-400/[.06] p-3">
          {!!related?.length && (
            <>
              <p className="text-sm font-medium text-zinc-100">{t("moreFree")}</p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {related.map((item) => (
                  <Link key={item.id} href={`/wallpapers/${item.id}`} prefetch={false}
                    onClick={() => trackGalleryEvent("related_click", {
                      surface: "detail", wallpaper_id: wallpaperId, after_download: true,
                    })}
                    className="group overflow-hidden rounded-xl bg-black/30 text-xs text-zinc-200">
                    {/* eslint-disable-next-line @next/next/no-img-element -- existing gallery thumbnails */}
                    <img alt="" src={item.thumb} width={160} height={82} className="h-20 w-full object-cover" />
                    <span className="block truncate p-2 group-hover:text-violet-200">{item.title}</span>
                  </Link>
                ))}
              </div>
            </>
          )}
          <Link href={price && create ? create.href : "/pricing"}
            data-create-mode={price ? create?.mode : undefined} prefetch={false} className="mt-3 block text-xs leading-5 text-violet-200 underline-offset-4 hover:underline">
            {price && create ? t("price", { count: price }) : t("seePricing")} →
          </Link>
        </aside>
      )}
    </div>
  );
}

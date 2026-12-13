"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { downloadImage, timestampedBaseName } from "@/lib/download";
import type { DeviceCategory } from "@/lib/media";
import { trackGalleryEvent } from "@/lib/gallery-events";
import Button from "./ui/Button";
import ToastStack, { type ToastItem } from "./ui/Toast";

interface WallpaperDownloadButtonProps {
  /** Stable preset id — the only thing used in the file name. */
  wallpaperId: string;
  dimensions?: string;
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
  const [toasts, setToasts] = useState<readonly ToastItem[]>([]);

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
      if (mode === "similar") trackGalleryEvent("create_similar_click", fields);
      if (mode === "style") trackGalleryEvent("create_style_click", fields);
    };
    document.addEventListener("click", onCreate, true);
    return () => document.removeEventListener("click", onCreate, true);
  }, [device, wallpaperId]);

  const dismissToast = (id: number) =>
    setToasts((current) => current.filter((toast) => toast.id !== id));

  const handleDownload = async () => {
    if (downloading) return;
    if (device) trackGalleryEvent("download_click", { wallpaper_id: wallpaperId, device, surface: "detail" });
    setDownloading(true);
    try {
      const outcome = await downloadImage({
        url: image,
        baseName: timestampedBaseName(`wallhaze-${wallpaperId}`),
      });
      if (outcome === "downloaded") {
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
    </div>
  );
}

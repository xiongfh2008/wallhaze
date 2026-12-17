"use client";

import { useEffect, useId, useRef, useState } from "react";
import { trackGalleryEvent } from "@/lib/gallery-events";
import { useTranslations } from "next-intl";
import { SpinnerIcon } from "@/components/icons";
import { useHydrated } from "@/components/useHydrated";

function PlayIcon({ playing }: { playing: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className="size-5">
      {playing ? <path d="M7 5h4v14H7zM13 5h4v14h-4z" /> : <path d="M8 5v14l11-7z" />}
    </svg>
  );
}

/**
 * Minimal silent looping video player used by demos, the Studio result and My
 * Creations. It loads lazily, never autoplays except after an explicit demo
 * selection (reduced-motion still wins), and exposes a text control in
 * addition to the native keyboard/focus behavior.
 */
export default function LiveVideoPlayer({
  src,
  poster,
  durationSeconds,
  className = "",
  label,
  fit = "contain",
  autoPlay = false,
  publicGallery,
  fallbackGradient = "from-violet-700/40 via-zinc-950 to-black",
}: {
  src: string;
  poster: string | null;
  durationSeconds: number | null;
  className?: string;
  label: string;
  fit?: "contain" | "cover";
  /** Start playback after an explicit user selection (reduced-motion wins). */
  autoPlay?: boolean;
  fallbackGradient?: string;
  /** Only for approved public catalogue items, never private creations. */
  publicGallery?: { id: string; surface: "gallery" | "detail" };
}) {
  const t = useTranslations("liveStudio");
  const gallery = useTranslations("liveGallery");
  const ready = useHydrated();
  const [waiting, setWaiting] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const playerId = useId();
  const played = useRef<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!autoPlay || typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const video = videoRef.current;
    if (!video) return;
    void video.play().catch(() => {
      // Autoplay can be blocked; the visible play control remains.
    });
  }, [autoPlay, src]);

  // Do not run competing loops or continue playback in a hidden tab.
  useEffect(() => {
    const pause = () => { const video = videoRef.current; if (video && !video.paused) video.pause(); };
    const onPeer = (event: Event) => { if ((event as CustomEvent<string>).detail !== playerId) pause(); };
    const onVisibility = () => { if (document.hidden) pause(); };
    window.addEventListener("wallhaze:video-play", onPeer);
    document.addEventListener("visibilitychange", onVisibility);
    return () => { window.removeEventListener("wallhaze:video-play", onPeer); document.removeEventListener("visibilitychange", onVisibility); };
  }, [playerId]);

  const toggle = async () => {
    const video = videoRef.current;
    if (!video) return;
    if (failed) {
      if (!publicGallery) return;
      setFailed(false);
      video.load();
    }
    if (video.paused) {
      if (publicGallery) setWaiting(true);
      try {
        await video.play();
      } catch {
        // A rejected play() is often an interrupted/aborted play, not a
        // broken file (e.g. the page hid while it was starting). Only a real
        // media error should replace the preview with the failure message.
        if (video.paused) { setWaiting(false); setPlaying(false); }
        if (video.error) setFailed(true);
      }
    } else {
      video.pause();
    }
  };

  return (
    <div className={`group relative h-full w-full overflow-hidden bg-black ${className}`}>
      {!poster && !playing && !failed ? (
        <div
          aria-hidden
          className={`absolute inset-0 bg-gradient-to-br ${fallbackGradient}`}
        />
      ) : null}
      <video
        ref={videoRef}
        src={src}
        poster={poster ?? undefined}
        muted
        loop
        playsInline
        preload="none"
        controls={!!publicGallery && !ready}
        aria-label={label}
        className={`relative h-full w-full transition-opacity ${
          fit === "cover" ? "object-cover" : "object-contain"
        } ${poster || playing || failed ? "opacity-100" : "opacity-0"}`}
        onPlay={() => {
          setPlaying(true);
          window.dispatchEvent(new CustomEvent("wallhaze:video-play", { detail: playerId }));
        }}
        onLoadStart={event => {
          setFailed(false);
          setPlaying(!event.currentTarget.paused);
        }}
        onWaiting={event => {
          if (publicGallery && !event.currentTarget.paused) setWaiting(true);
        }}
        onPlaying={() => {
          setPlaying(true);
          setWaiting(false);
          if (publicGallery && played.current !== publicGallery.id) {
            played.current = publicGallery.id;
            trackGalleryEvent("live_preview_play", {surface:publicGallery.surface,wallpaper_id:publicGallery.id,media_type:"video"});
          }
        }}
        onPause={() => { setPlaying(false); setWaiting(false); }}
        onError={() => { setFailed(true); setPlaying(false); setWaiting(false); }}
      />
      {publicGallery ? ready && (
        <button type="button" onClick={() => void toggle()}
          aria-label={failed ? gallery("retry") : playing ? t("pause") : t("play")}
          aria-describedby={playerId}
          aria-busy={waiting}
          className={`absolute inset-0 flex cursor-pointer items-center justify-center text-white focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-violet-200 ${failed ? "bg-black/80" : ""}`}>
          <span className="sr-only" id={playerId}>{failed ? t("videoUnavailable") : waiting ? gallery("loading") : label}</span>
          {failed ? (
            <span role="status" className="flex max-w-[80%] flex-col items-center gap-2 text-sm">
              {t("videoUnavailable")}
              <span className="rounded-full border border-white/40 px-4 py-1.5">{gallery("retry")}</span>
            </span>
          ) : (
            <span className={`flex items-center justify-center rounded-full border border-white/40 bg-black/40 shadow-lg backdrop-blur-sm transition-colors group-hover:bg-violet-600/90 ${playing && !waiting ? "absolute bottom-3 right-3 size-11" : "size-14"}`}>
              {waiting ? <SpinnerIcon className="size-5 motion-reduce:animate-none" /> : <PlayIcon playing={playing} />}
            </span>
          )}
        </button>
      ) : failed ? (
        <div className="absolute inset-0 flex items-center justify-center bg-black/70 px-4 text-center text-sm text-amber-200">
          {t("videoUnavailable")}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => void toggle()}
          aria-label={playing ? t("pause") : t("play")}
          className={`absolute left-1/2 top-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/30 bg-black/60 text-white outline-none backdrop-blur transition hover:bg-black/80 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-violet-400/80 ${playing ? "opacity-0 group-hover:opacity-100" : "opacity-100"}`}
        >
          <PlayIcon playing={playing} />
        </button>
      )}
      {publicGallery ? ready && !failed && (
        <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-2 rounded-lg bg-black/60 px-2 py-1 text-xs font-medium tabular-nums text-white backdrop-blur-sm">
          <svg aria-hidden="true" className="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M11 5 6 9H3v6h3l5 4zM16 10l5 5m0-5-5 5" />
          </svg>
          <span className="sr-only">{t("mutedBadge")}</span>
          {durationSeconds ? t("durationBadge", { seconds: durationSeconds }) : null}
        </div>
      ) : (
        <div className="pointer-events-none absolute bottom-2 left-2 flex items-center gap-1.5">
          {durationSeconds ? (
            <span className="rounded-full bg-black/70 px-2 py-0.5 text-[11px] font-medium text-white/85 backdrop-blur">
              {t("durationBadge", { seconds: durationSeconds })}
            </span>
          ) : null}
          <span className="rounded-full bg-black/70 px-2 py-0.5 text-[11px] font-medium text-white/65 backdrop-blur">
            {t("mutedBadge")}
          </span>
        </div>
      )}
    </div>
  );
}

"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";

// Expand the original element in place. Reparenting or cloning a video would
// restart playback and could trigger a second download on mobile browsers.
export default function FullscreenPreview({ children }: { children: ReactNode }) {
  const t = useTranslations("ui");
  const stage = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  function close() {
    if (history.state?.wallhazePreview) history.back();
    else setOpen(false);
  }

  useEffect(() => {
    if (!open || !stage.current) return;
    const button = toggle.current;
    const root = stage.current;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const outside: HTMLElement[] = [];
    for (let el: HTMLElement | null = root; el && el !== document.body; el = el.parentElement) {
      for (const sibling of Array.from(el.parentElement?.children ?? [])) {
        if (sibling instanceof HTMLElement && sibling !== el && !sibling.inert) {
          sibling.inert = true;
          outside.push(sibling);
        }
      }
    }
    button?.focus({ preventScroll: true });
    function onBack() { setOpen(false); }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
      } else if (event.key === "Tab") {
        const controls = Array.from(root.querySelectorAll<HTMLButtonElement>("button:enabled"));
        const current = controls.indexOf(document.activeElement as HTMLButtonElement);
        const next = (current + (event.shiftKey ? -1 : 1) + controls.length) % controls.length;
        controls[next]?.focus({ preventScroll: true });
        event.preventDefault();
      }
    }
    window.addEventListener("popstate", onBack);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("popstate", onBack);
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      outside.forEach(el => { el.inert = false; });
      button?.focus({ preventScroll: true });
    };
  }, [open]);

  const label = t(open ? "exitFullscreen" : "fullscreen");
  return (
    <div ref={stage} role={open ? "dialog" : undefined} aria-modal={open || undefined}
      aria-label={open ? t("fullscreen") : undefined}
      className={open ? "fixed inset-0 z-[100] h-dvh w-full bg-black" : "relative h-full w-full"}>
      {children}
      <button type="button" ref={toggle} aria-label={label} title={label}
        className="absolute right-2 top-2 z-10 flex size-11 items-center justify-center rounded-full border border-white/30 bg-black/65 text-white hover:bg-black/90 focus-visible:ring-2 focus-visible:ring-white"
        onClick={() => {
          if (open) return close();
          history.pushState({ ...history.state, wallhazePreview: true }, "", location.href);
          setOpen(true);
        }}>
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" stroke="currentColor" fill="none" strokeWidth="2" strokeLinecap="round">
          <path d={open ? "M5 5l14 14M5 19L19 5" : "M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6"} />
        </svg>
      </button>
    </div>
  );
}

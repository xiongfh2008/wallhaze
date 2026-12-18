"use client";

import { useEffect, type MouseEvent, type ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { useHydrated } from "@/components/useHydrated";
import { galleryParams, readGalleryView, withGalleryQuery } from "@/lib/gallery-view";

const KEY = "wallhaze:gallery-return:v1";
type Position = { path: string; query: string; top: number; time: number };

function readPosition(): Position | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const value = JSON.parse(raw);
    if (typeof value?.path !== "string" || typeof value.query !== "string" ||
      !Number.isFinite(value.top) || !Number.isFinite(value.time) || Date.now() - value.time > 1800000) return null;
    return value;
  } catch { return null; }
}

// Keep public detail URLs clean, even for search crawlers and new tabs.
export function rememberGalleryCard(event: MouseEvent<HTMLDivElement>) {
  if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const a = event.target instanceof Element ? event.target.closest("a") : null;
  if (!a || a.origin !== location.origin || !/\/(?:live-)?wallpapers\/[\w-]+$/.test(a.pathname)) return;
  const position: Position = {
    path: a.pathname, top: a.getBoundingClientRect().top, time: Date.now(),
    query: galleryParams(readGalleryView(location.search)).toString(),
  };
  try { sessionStorage.setItem(KEY, JSON.stringify(position)); } catch { /* Filters still live in the address. */ }
}

export function useGalleryPosition(search: string | null) {
  useEffect(() => {
    if (search === null) return;
    const position = readPosition();
    if (!position || position.query !== galleryParams(readGalleryView(search)).toString()) return;
    let frame = requestAnimationFrame(() => {
      // Let the device sections settle and the router finish scroll restoration.
      frame = requestAnimationFrame(() => {
        const card = Array.from(document.querySelectorAll<HTMLAnchorElement>("[data-gallery] a"))
          .find(a => a.pathname === position.path && a.getClientRects().length > 0);
        if (!card) return;
        card.focus({ preventScroll: true });
        // Site-wide smooth scrolling would animate through several screens
        // on page two, briefly leaving the focused card far outside the viewport.
        const top = Math.max(80, Math.min(innerHeight - 110, position.top));
        window.scrollBy({ top: card.getBoundingClientRect().top - top, behavior: "instant" });
        try { sessionStorage.removeItem(KEY); } catch { /* optional */ }
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [search]);
}

export default function GalleryReturn({ children, className, id, live = false }: {
  children: ReactNode; className: string; id: string; live?: boolean;
}) {
  const hydrated = useHydrated();
  const position = hydrated ? readPosition() : null;
  // During a client navigation the detail can render before the router
  // commits location.pathname. Use the server-resolved artwork instead.
  const section = live ? "/live-wallpapers" : "/wallpapers";
  const href = position && position.path.endsWith(section + "/" + id)
    ? withGalleryQuery("/wallpapers", readGalleryView(position.query))
    : section;
  return <Link href={href} className={className} prefetch={false}>{children}</Link>;
}

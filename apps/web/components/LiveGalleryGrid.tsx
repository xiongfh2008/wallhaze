"use client";

import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { LiveGroup } from "@/lib/public-live-wallpapers";

type Card = { id: string; group: LiveGroup | null; content: ReactNode };
const readHash = () => window.location.hash.slice(1);
const serverHash = () => null;

function subscribe(notify: () => void) {
  window.addEventListener("hashchange", notify);
  window.addEventListener("popstate", notify);
  return () => {
    window.removeEventListener("hashchange", notify);
    window.removeEventListener("popstate", notify);
  };
}

// Keep all detail links and players in the initial HTML. Before hydration
// the category links jump to the first matching card, including without JS.
export default function LiveGalleryGrid({ cards, groups }: { cards: Card[]; groups: LiveGroup[] }) {
  const t = useTranslations("liveGallery");
  const hash = useSyncExternalStore(subscribe, readHash, serverHash);
  const active = groups.find(group => group === hash) ?? "all";
  const grid = useRef<HTMLDivElement>(null);

  useEffect(() => {
    grid.current?.querySelectorAll<HTMLVideoElement>("[hidden] video").forEach(video => {
      if (!video.paused) video.pause();
    });
  }, [active]);

  return (
    <>
      <nav aria-label={t("categories")} className="mb-5 flex flex-wrap items-center justify-between gap-x-3 sm:justify-start border-b border-white/10 sm:gap-x-8">
        {(["all", ...groups] as const).map(group => {
          const count = group === "all" ? cards.length : cards.filter(card => card.group === group).length;
          const selected = active === group;
          return (
            <a key={group} href={"#" + group} aria-current={selected ? "true" : undefined}
              aria-label={t(group)} title={t(group)}
              className={`relative flex min-h-12 items-center gap-1.5 py-3 text-sm font-medium transition-colors focus-visible:outline-violet-300 sm:gap-2 sm:text-base ${selected ? "text-violet-200" : "text-zinc-400 hover:text-white"}`}>
              <span className="sm:hidden">{group === "all" ? t("all") : t(`${group}Short`)}</span>
              <span className="hidden sm:inline">{t(group)}</span>
              <span className={`text-xs tabular-nums ${selected ? "text-violet-300" : "text-zinc-400"}`}>{count}</span>
              {selected && <span aria-hidden className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-violet-400" />}
            </a>
          );
        })}
      </nav>
      <div ref={grid} id={hash === null ? "all" : undefined} className="grid scroll-mt-24 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card, index) => (
          <div key={card.id} data-live-group={card.group}
            id={hash === null && card.group && cards.findIndex(c => c.group === card.group) === index ? card.group : undefined}
            className="min-w-0 scroll-mt-24" hidden={active !== "all" && card.group !== active}>
            {card.content}
          </div>
        ))}
      </div>
    </>
  );
}

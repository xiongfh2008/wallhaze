"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { downloadWallpaper } from "@/lib/wallpaper-downloads";
import { collectionsForWallpaper } from "@/lib/collections";
import { pixelQuery } from "@/lib/gallery-filters";
import { FACETS, EMPTY_FACETS, matchesFacets, wallpaperTags, sortDocumentedReleases, type FacetGroup, type FacetSelection } from "@/lib/wallpaper-discovery";
import { useTranslations } from "next-intl";
import {
  PUBLIC_WALLPAPERS,
  FEATURED_WALLPAPERS,
  styleCategoryOf,
  type PresetWallpaper,
} from "@/lib/wallpapers";
import {
  WALLPAPER_STYLES,
  STYLE_GROUPS,
  type StyleCategory,
  type StyleId,
  type WallStyle,
} from "@/lib/styles";
import {
  favoriteKeyOf,
  getFavoritesSnapshot,
  getServerFavoritesSnapshot,
  subscribeFavorites,
  toggleFavorite,
} from "@/lib/favorites";
import {
  markDownloading,
  markDownloadFinished,
} from "@/lib/download";
import Input from "./ui/Input";
import Select from "./ui/Select";
import Button from "./ui/Button";
import EmptyState from "./ui/EmptyState";
import ToastStack, { type ToastItem } from "./ui/Toast";
import Pagination from "./ui/Pagination";
import ImageCard from "./ui/ImageCard";
import { SearchIcon } from "./icons";
import {
  DEVICE_ORDER,
  formatAspectRatio,
  sortMediaForPreferredDevice,
  type DeviceCategory,
} from "@/lib/media";
import { detectDeviceProfile, readScreenInfo } from "@/lib/studio/device";

/* ---- Filter model ----
   One classification system, derived entirely from lib/styles.ts: the
   STYLE_GROUPS categories (only those with presets are shown), with an
   optional style refinement inside the selected category. Nothing here is
   hardcoded against the style data. */

type CategoryFilter = StyleCategory | "all";
type SortId = "default" | "name" | "releases" | "featured";

/** Cards revealed per "Load more" step. */
const PAGE_SIZE = 60;

/** Categories that actually contain presets, in STYLE_GROUPS order. */
const CATEGORY_IDS: readonly CategoryFilter[] = [
  "all",
  ...STYLE_GROUPS.map((group) => group.id as CategoryFilter).filter((id) =>
    PUBLIC_WALLPAPERS.some(
      (wallpaper) => styleCategoryOf(wallpaper.styleId) === id
    )
  ),
];

/** Styles with presets inside one category, in declaration order. */
function styleOptionsForCategory(category: StyleCategory): WallStyle[] {
  return WALLPAPER_STYLES.filter(
    (style) =>
      style.category === category &&
      PUBLIC_WALLPAPERS.some((wallpaper) => wallpaper.styleId === style.id)
  );
}

let nextToastId = 0;
const pushToast = (
  list: readonly ToastItem[],
  message: string,
  tone: ToastItem["tone"]
): ToastItem[] => [...list, { id: ++nextToastId, message, tone }];

/**
 * The full wallpaper browser behind /wallpapers: client-side search,
 * category → style filtering, honest sort options, favorites and downloads
 — all over the static preset list, no backend and no AI calls.
 */
export default function WallpaperBrowser({
  deviceFilter,
  initialStyle = null,
  initialQuery = "",
  onDeviceReset,
}: {
  deviceFilter: "all" | DeviceCategory;
  initialStyle?: StyleId | null;
  initialQuery?: string;
  onDeviceReset?: () => void;
}) {
  const t = useTranslations("gallery");
  const tUi = useTranslations("ui");
  const tPagination = useTranslations("pagination");
  const tCommon = useTranslations("common");
  const tWallpapers = useTranslations("galleryWallpapers");
  const tStyles = useTranslations("styleLabels");
  const tGroups = useTranslations("groupLabels");
  const tDevices = useTranslations("devices");
  const tCollections = useTranslations("collections");
  const discovery = useTranslations("wallpaperDiscovery");
  const [facets, setFacets] = useState<FacetSelection>(EMPTY_FACETS);

  // Two-tier filter: category first, optional style refinement inside it.
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>(initialStyle ? styleCategoryOf(initialStyle) ?? "all" : "all");
  const [activeStyle, setActiveStyle] = useState<StyleId | null>(initialStyle);
  const [preferredDevice, setPreferredDevice] = useState<DeviceCategory | null>(null);
  // Use the same viewport classification as the Studio; this only changes
  // ordering when "All devices" is selected, never hides other work.
  useEffect(() => {
    const info = readScreenInfo();
    const profile = info ? detectDeviceProfile(info) : null;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser facts after hydration
    setPreferredDevice(profile?.device ?? null);
  }, []);
  // Local search across title, style name and description. Purely client
  // side over the static preset list — no backend, no AI.
  const [query, setQuery] = useState(initialQuery);
  // Only documented public releases have dates. Unknown dates are never fabricated.
  const [sort, setSort] = useState<SortId>("default");
  // Load-more pagination over the filtered list.
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  // Favorites live in localStorage (an external system) and are shared with
  // the generator's My Library panel through the same store, so every heart
  // stays in sync. SSR/hydration render the empty snapshot first.
  const favorites = useSyncExternalStore(
    subscribeFavorites,
    getFavoritesSnapshot,
    getServerFavoritesSnapshot
  );
  const [toasts, setToasts] = useState<readonly ToastItem[]>([]);
  // Per-card download-in-flight tracking: one card downloading never
  // disables the others.
  const [downloadingIds, setDownloadingIds] = useState<ReadonlySet<string>>(
    new Set()
  );

  const favoriteKeys = new Set(favorites.map((favorite) => favorite.key));

  const dismissToast = (id: number) =>
    setToasts((current) => current.filter((toast) => toast.id !== id));

  const localizedTitle = (wallpaper: PresetWallpaper) =>
    tWallpapers(`${wallpaper.id}.title`);
  const localizedAlt = (wallpaper: PresetWallpaper) =>
    tWallpapers(`${wallpaper.id}.alt`);

  const activeStyleOptions = useMemo(
    () =>
      activeCategory === "all"
        ? []
        : styleOptionsForCategory(activeCategory),
    [activeCategory]
  );

  // Category totals follow the current device, search and exact pixel filter.
  const matches = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    const pixels = pixelQuery(trimmed);
    const words = trimmed.split(/\s+/);
    return PUBLIC_WALLPAPERS.filter((wallpaper) => {
      if (
        deviceFilter !== "all" &&
        !wallpaper.nativeDevices.includes(deviceFilter)
      ) {
        return false;
      }
      if (!matchesFacets(wallpaper.id, facets)) return false;
      if (pixels) return `${wallpaper.width}x${wallpaper.height}` === pixels;
      if (trimmed) {
        const haystack = [
          localizedTitle(wallpaper),
          localizedAlt(wallpaper),
          tStyles(wallpaper.styleId),
          wallpaper.styleId,
          wallpaper.title,
          ...wallpaper.nativeDevices.flatMap((device) => [
            device, tDevices(device), tCollections(`headings.${device}`),
          ]),
          ...collectionsForWallpaper(wallpaper).flatMap(({ slug }) => [
            slug, tCollections(`${slug}.title`),
          ]),
          ...wallpaperTags(wallpaper.id).flatMap(tag => [tag, discovery(tag)]),
          wallpaper.canOfferDownload ? "free wallpapers" : "",
        ]
          .join(" ")
          .toLowerCase();
        if (!words.every((word) => haystack.includes(word))) return false;
      }
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- localized* close over stable translation functions
  }, [query, deviceFilter, facets, tWallpapers, tStyles, tDevices, tCollections, discovery]);

  const visibleWallpapers = useMemo(() => {
    let list = matches.filter((wallpaper) =>
      (activeCategory === "all" || styleCategoryOf(wallpaper.styleId) === activeCategory) &&
      (!activeStyle || wallpaper.styleId === activeStyle)
    );
    if (sort === "name") {
      list.sort((a, b) =>
        localizedTitle(a).localeCompare(localizedTitle(b))
      );
    } else if (sort === "releases") {
      list = sortDocumentedReleases(list);
    } else if (sort === "featured") {
      const featured = new Set(FEATURED_WALLPAPERS.map(item => item.id));
      list.sort((a, b) => Number(featured.has(b.id)) - Number(featured.has(a.id)));
    } else if (deviceFilter === "all" && preferredDevice) {
      list = sortMediaForPreferredDevice(list, preferredDevice);
    }
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- localized* close over stable translation functions
  }, [activeCategory, activeStyle, matches, sort, deviceFilter, preferredDevice, tWallpapers]);

  const shownWallpapers = visibleWallpapers.slice(0, visibleCount);
  // Device sections use the file's primary native class. Groups are ordered so
  // the current screen's format appears first, but every device stays visible.
  const deviceOrder = preferredDevice
    ? [preferredDevice, ...DEVICE_ORDER.filter((id) => id !== preferredDevice)]
    : [...DEVICE_ORDER];
  const deviceGroups = deviceOrder
    .map((device) => ({
      device,
      items: shownWallpapers.filter(
        (wallpaper) => wallpaper.nativeDevices[0] === device
      ),
    }))
    .filter((group) => group.items.length > 0);
  const gridClass: Record<DeviceCategory, string> = {
    phone: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5",
    tablet: "grid-cols-2 md:grid-cols-3 lg:grid-cols-4",
    desktop: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
  };
  // Mirror the max-w-6xl grid above, including px-6 and the 16/20px gaps.
  const gridSizes: Record<DeviceCategory, string> = {
    phone: "(min-width: 1152px) 205px, (min-width: 1024px) calc((100vw - 128px) / 5), (min-width: 768px) calc((100vw - 88px) / 3), (min-width: 640px) calc((100vw - 80px) / 3), calc((100vw - 64px) / 2)",
    tablet: "(min-width: 1152px) 261px, (min-width: 1024px) calc((100vw - 108px) / 4), (min-width: 768px) calc((100vw - 88px) / 3), calc((100vw - 64px) / 2)",
    desktop: "(min-width: 1152px) 355px, (min-width: 1024px) calc((100vw - 88px) / 3), (min-width: 768px) calc((100vw - 68px) / 2), (min-width: 640px) calc((100vw - 64px) / 2), calc(100vw - 48px)",
  };
  const hasActiveFilters =
    activeCategory !== "all" ||
    activeStyle !== null ||
    deviceFilter !== "all" ||
    query.trim() !== "" || Object.values(facets).some(Boolean);

  const resetFilters = () => {
    setActiveCategory("all");
    setActiveStyle(null);
    setQuery("");
    setFacets(EMPTY_FACETS);
    setVisibleCount(PAGE_SIZE);
    onDeviceReset?.();
  };

  const handleCategorySelect = (next: CategoryFilter) => {
    // Switching category resets the style refinement — the old sub-filter
    // may not exist in the new category.
    setActiveCategory(next);
    setActiveStyle(null);
    setVisibleCount(PAGE_SIZE);
  };

  // Saves or unsaves a preset wallpaper. Only touches the favorites store —
  // never the generator state and never an AI request.
  const handleToggleGalleryFavorite = (wallpaper: PresetWallpaper) => {
    const outcome = toggleFavorite({
      key: favoriteKeyOf("gallery", wallpaper.id, wallpaper.image ?? ""),
      source: "gallery",
      sourceId: wallpaper.id,
      title: localizedTitle(wallpaper),
      imageUrl: wallpaper.image ?? "",
      styleId: wallpaper.styleId,
      device: null,
    });
    if (outcome === "limit-reached") {
      setToasts((current) =>
        pushToast(current, tCommon("favoriteLimit"), "warning")
      );
    } else if (outcome === "unavailable") {
      setToasts((current) =>
        pushToast(current, tCommon("favoritesUnavailable"), "warning")
      );
    }
  };

  // Downloads the preset artwork through the shared helper — never triggers
  // the generator, favorites or navigation. The file name uses the preset's
  // internal id (URL-safe, stable), never the remote URL or its query string.
  const handleDownloadGalleryWallpaper = async (wallpaper: PresetWallpaper) => {
    if (!wallpaper.canOfferDownload || !wallpaper.image || downloadingIds.has(wallpaper.id)) return;
    setDownloadingIds((current) => markDownloading(current, wallpaper.id));
    try {
      const outcome = await downloadWallpaper("image", wallpaper.id, "gallery");
      if (outcome === "downloaded") {
        setToasts((current) =>
          pushToast(
            current,
            t("downloadSaved", { title: localizedTitle(wallpaper) }),
            "success"
          )
        );
      } else if (outcome === "opened") {
        setToasts((current) =>
          pushToast(current, tCommon("downloadOpened"), "warning")
        );
      } else {
        setToasts((current) =>
          pushToast(current, tCommon("downloadFailed"), "error")
        );
      }
    } catch {
      // Defensive: downloadImage is designed not to reject, but any surprise
      // failure must not surface as an unhandled promise rejection.
      setToasts((current) =>
        pushToast(current, tCommon("downloadFailed"), "error")
      );
    } finally {
      setDownloadingIds((current) =>
        markDownloadFinished(current, wallpaper.id)
      );
    }
  };

  return (
    <div>
      {/* Search + sort */}
      <div className="mb-3 flex flex-wrap items-center gap-2 md:gap-4">
        <Input
          type="text"
          maxLength={80}
          aria-label={t("searchAria")}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setVisibleCount(PAGE_SIZE);
          }}
          placeholder={t("searchPlaceholder")}
          className="w-full md:max-w-xs"
          trailing={
            query !== "" ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label={t("clearSearchAria")}
                className="flex h-6 w-6 items-center justify-center rounded-full text-zinc-500 outline-none transition hover:text-zinc-100 focus-visible:ring-2 focus-visible:ring-violet-400/60"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  className="h-3.5 w-3.5"
                  aria-hidden
                >
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            ) : null
          }
        />
        <button
          type="button"
          className="shrink-0 rounded-full border border-white/15 px-3 py-2 text-xs text-violet-200 hover:bg-white/10 aria-pressed:bg-violet-500/25"
          aria-pressed={pixelQuery(query) === "1920x1080"}
          onClick={() => {
            resetFilters();
            if (pixelQuery(query) !== "1920x1080") setQuery("1920 × 1080");
          }}
        >
          1920 × 1080
        </button>
        <div className="ml-auto flex items-center gap-2">
          <label
            htmlFor="wallpaper-sort"
            className="text-xs font-medium uppercase tracking-wide text-zinc-500"
          >
            {t("sortLabel")}
          </label>
          <Select
            id="wallpaper-sort"
            aria-label={t("sortAria")}
            value={sort}
            onChange={(event) => {
              setSort(event.target.value as SortId);
              setVisibleCount(PAGE_SIZE);
            }}
            options={[
              { value: "default", label: t("sortDefault") },
              { value: "name", label: t("sortName") },
              { value: "releases", label: discovery("releases") },
              { value: "featured", label: discovery("featured") },
            ]}
            className="w-32 md:w-40"
          />
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-end gap-3">
        {(Object.keys(FACETS) as FacetGroup[]).map(group => (
          <label key={group} className="text-xs text-zinc-400">
            {discovery(group)}
            <select value={facets[group]} onChange={event => { setFacets(old => ({ ...old, [group]: event.target.value })); setVisibleCount(PAGE_SIZE); }}
              className="mt-1 block min-h-10 rounded-xl border border-white/15 bg-zinc-900 px-3 text-sm text-zinc-200">
              <option value="">{t("allCategory")}</option>
              {FACETS[group].filter(tag => PUBLIC_WALLPAPERS.some(item => wallpaperTags(item.id).some(value => value === tag))).map(tag => <option key={tag} value={tag}>{discovery(tag)}</option>)}
            </select>
          </label>
        ))}
        <p className="w-full text-xs text-zinc-500">{discovery("tagNote")}{sort === "releases" ? " " + discovery("dateNote") : ""}</p>
      </div>
      {/* Category filter — derived from STYLE_GROUPS, only non-empty ones */}
      <div
        role="group"
        aria-label={t("categoryGroupAria")}
        className="mb-3 flex gap-2 overflow-x-auto py-1.5 pl-0.5 [scrollbar-width:thin] md:flex-wrap"
      >
        {CATEGORY_IDS.map((id) => {
          const active = activeCategory === id;
          const count =
            id === "all"
              ? matches.length
              : matches.filter(
                  (wallpaper) => styleCategoryOf(wallpaper.styleId) === id
                ).length;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={active}
              onClick={() => handleCategorySelect(id)}
              className={`shrink-0 rounded-full border px-3 py-2 text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/60 ${
                active
                  ? "border-violet-400/70 bg-violet-500/20 text-white shadow-[0_0_18px_rgba(139,92,246,0.35)]"
                  : "border-white/10 bg-white/5 text-zinc-400 hover:border-white/25 hover:text-zinc-100"
              }`}
            >
              {id === "all" ? t("allCategory") : tGroups(id)}
              <span className="ml-1.5 text-xs text-zinc-500">{count}</span>
            </button>
          );
        })}
      </div>

      {/* Style refinement inside the selected category */}
      {activeStyleOptions.length > 0 && (
        <div
          role="group"
          aria-label={t("styleGroupAria", {
            category: tGroups(activeCategory),
          })}
          className="mb-6 flex flex-wrap gap-2"
        >
          <button
            type="button"
            aria-pressed={activeStyle === null}
            onClick={() => {
              setActiveStyle(null);
              setVisibleCount(PAGE_SIZE);
            }}
            className={`rounded-full border px-3 py-1.5 text-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/60 ${
              activeStyle === null
                ? "border-violet-400/70 bg-violet-500/20 text-white"
                : "border-white/10 bg-white/5 text-zinc-400 hover:border-white/25 hover:text-zinc-100"
            }`}
          >
            {t("allStyles")}
          </button>
          {activeStyleOptions.map((style) => {
            const active = activeStyle === style.id;
            return (
              <button
                key={style.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setActiveStyle(style.id);
                  setVisibleCount(PAGE_SIZE);
                }}
                className={`rounded-full border px-3 py-1.5 text-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/60 ${
                  active
                    ? "border-violet-400/70 bg-violet-500/20 text-white"
                    : "border-white/10 bg-white/5 text-zinc-400 hover:border-white/25 hover:text-zinc-100"
                }`}
              >
                {tStyles(style.id)}
              </button>
            );
          })}
        </div>
      )}

      <ToastStack
        toasts={toasts}
        onDismiss={dismissToast}
        dismissLabel={tUi("dismiss")}
        className="mb-6"
      />

      {visibleWallpapers.length === 0 ? (
        <EmptyState
          title={deviceFilter === "all" ? t("emptyTitle") : t("noDeviceTitle")}
          body={deviceFilter === "all" ? t("emptyBody") : t("noDeviceBody")}
          icon={<SearchIcon className="h-5 w-5" />}
          action={
            hasActiveFilters ? (
              <Button variant="outline" size="sm" onClick={resetFilters}>
                {t("clearFilters")}
              </Button>
            ) : null
          }
        />
      ) : (
        <>
          <div className="space-y-10">
            {deviceGroups.map((group, groupIndex) => (
              <section key={group.device} aria-labelledby={`device-${group.device}`}>
                <div className="mb-3 flex items-baseline gap-2">
                  <h3
                    id={`device-${group.device}`}
                    className="text-sm font-semibold text-zinc-200"
                  >
                    {tDevices(group.device)}
                  </h3>
                  <span className="text-xs text-zinc-500">
                    {group.items.length}
                  </span>
                </div>
                <div
                  className={`grid items-start gap-4 md:gap-5 ${gridClass[group.device]}`}
                >
                  {group.items.map((wallpaper, index) => {
                    const favorited = favoriteKeys.has(
                      favoriteKeyOf(
                        "gallery",
                        wallpaper.id,
                        wallpaper.image ?? ""
                      )
                    );
                    return (
                      <ImageCard
                        key={wallpaper.id}
                        href={`/wallpapers/${wallpaper.id}`}
                        image={wallpaper.image ?? undefined}
                        gradient={wallpaper.gradient}
                        reviewLabel={t("reviewOnly")}
                        alt={localizedAlt(wallpaper)}
                        title={localizedTitle(wallpaper)}
                        styleLabel={tStyles(wallpaper.styleId)}
                        viewLabel={t("cardViewAria", {
                          title: localizedTitle(wallpaper),
                        })}
                        downloadLabel={t("cardDownloadAria", {
                          title: localizedTitle(wallpaper),
                        })}
                        downloading={downloadingIds.has(wallpaper.id)}
                        onDownload={
                          wallpaper.canOfferDownload
                            ? () => handleDownloadGalleryWallpaper(wallpaper)
                            : undefined
                        }
                        favoriteLabel={t("cardFavoriteAria", {
                          title: localizedTitle(wallpaper),
                        })}
                        unfavoriteLabel={t("cardUnfavoriteAria", {
                          title: localizedTitle(wallpaper),
                        })}
                        favorited={favorited}
                        onToggleFavorite={
                          wallpaper.canPubliclyDisplay
                            ? () => handleToggleGalleryFavorite(wallpaper)
                            : undefined
                        }
                        sizes={gridSizes[group.device]}
                        priority={groupIndex === 0 && index < 4}
                        aspectRatio={wallpaper.aspectRatio}
                        devices={wallpaper.nativeDevices}
                        ratioLabel={formatAspectRatio(
                          wallpaper.width,
                          wallpaper.height
                        )}
                        width={wallpaper.width}
                        height={wallpaper.height}
                      />
                    );
                  })}
                </div>
              </section>
            ))}
          </div>

          <Pagination
            shown={shownWallpapers.length}
            total={visibleWallpapers.length}
            labels={{
              loadMore: tPagination("loadMore"),
              showing: tPagination("showing", {
                shown: shownWallpapers.length,
                total: visibleWallpapers.length,
              }),
              end: tPagination("end"),
            }}
            onLoadMore={() => setVisibleCount((count) => count + PAGE_SIZE)}
            className="mt-10"
          />
        </>
      )}
    </div>
  );
}

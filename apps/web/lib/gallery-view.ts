import { galleryFilters } from "@/lib/gallery-filters";
import { FACETS, type FacetSelection } from "@/lib/wallpaper-discovery";
import { PUBLIC_WALLPAPERS, styleCategoryOf } from "@/lib/wallpapers";
import type { StyleCategory } from "@/lib/styles";

export const PAGE_SIZE = 60;
const modes = ["all", "static", "live"] as const;
const sorts = ["default", "name", "releases", "featured"] as const;
export type GalleryView = ReturnType<typeof galleryFilters> & {
  mode: typeof modes[number];
  category: StyleCategory | "all";
  facets: FacetSelection;
  sort: typeof sorts[number];
  visibleCount: number;
};

export function readGalleryView(search: string): GalleryView {
  const p = new URLSearchParams(search);
  const initial = galleryFilters(p);
  const category = p.get("category");
  const facet = (key: keyof FacetSelection) => FACETS[key].find(tag => tag === p.get(key)) ?? "";
  const page = Number(p.get("page"));
  return {
    ...initial,
    // Keep whitespace while typing. Trimming is done by the search matcher.
    query: (p.get("q") ?? "").slice(0, 80),
    mode: modes.find(value => value === p.get("media")) ?? (initial.style || initial.query ? "static" : "all"),
    category: (initial.style ? styleCategoryOf(initial.style)
      : PUBLIC_WALLPAPERS.map(item => styleCategoryOf(item.styleId)).find(c => c === category)) ?? "all",
    sort: sorts.find(value => value === p.get("sort")) ?? "default",
    facets: { color: facet("color"), scene: facet("scene"), mood: facet("mood") },
    visibleCount: Number.isInteger(page) && page > 0 && page <= Math.ceil(PUBLIC_WALLPAPERS.length / PAGE_SIZE)
      ? page * PAGE_SIZE : PAGE_SIZE,
  };
}

// Only these public filters are allowed in a shared link or a return path.
export function galleryParams(view: GalleryView, current = "") {
  const params = new URLSearchParams(current);
  const fields = {
    q: view.query, style: view.style,
    device: view.device === "all" ? null : view.device,
    category: view.category === "all" || view.style ? null : view.category,
    media: view.mode === (view.style || view.query.trim() ? "static" : "all") ? null : view.mode,
    sort: view.sort === "default" ? null : view.sort,
    page: view.visibleCount > PAGE_SIZE ? String(Math.ceil(view.visibleCount / PAGE_SIZE)) : null,
    ...view.facets,
  };
  for (const [key, value] of Object.entries(fields)) {
    if (value) params.set(key, value);
    else params.delete(key);
  }
  return params;
}

export function withGalleryQuery(path: string, view: GalleryView) {
  const query = galleryParams(view).toString();
  return query ? path + "?" + query : path;
}

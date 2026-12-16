/** @vitest-environment jsdom */
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import ImageCard from "@/components/ui/ImageCard";
import { webpSrcSet } from "@/lib/images";

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ prefetch, ...props }: ComponentProps<"a"> & { prefetch?: boolean }) =>
    createElement("a", { ...props, "data-prefetch": String(prefetch) }),
}));

function card(image?: string, priority = false) {
  const html = renderToStaticMarkup(createElement(ImageCard, {
    href: "/wallpapers/sakura-nights", image, alt: "Sakura Nights", title: "Sakura Nights",
    gradient: "from-black to-indigo-800", styleLabel: "Anime", reviewLabel: "Pending review",
    viewLabel: "View", downloadLabel: "Download", width: 768, height: 1376,
    sizes: "(min-width: 1152px) 205px, 50vw", priority,
  }));
  return new DOMParser().parseFromString(html, "text/html");
}

describe("gallery HTML before JavaScript runs", () => {
  it("does not hide a decoded bitmap while waiting for hydration", () => {
    const url = "/images/wallpapers/sakura-nights.jpg";
    const page = card(url, true);
    const img = page.querySelector("img")!;
    expect(img.classList.contains("opacity-0")).toBe(false);
    expect(img.closest(".opacity-0, .invisible, .hidden")).toBeNull();
    expect(img.getAttribute("src")).toBe(url);
    expect(img.srcset).toBe(webpSrcSet(url, "preview"));
    expect(img.srcset).not.toContain(url + " ");
    expect(img.sizes).toBe("(min-width: 1152px) 205px, 50vw");
    expect([img.width, img.height]).toEqual([768, 1376]);
    expect(img.getAttribute("loading")).toBe("eager");
    expect(img.closest("a")?.getAttribute("data-prefetch")).toBe("false");
    expect(img.closest("a")?.getAttribute("href")).toBe("/wallpapers/sakura-nights");
  });

  it("uses a plain lazy image when there are no variants", () => {
    const img = card("/example.jpg").querySelector("img")!;
    expect(img.getAttribute("src")).toBe("/example.jpg");
    expect(img.hasAttribute("srcset")).toBe(false);
    expect(img.hasAttribute("sizes")).toBe(false);
    expect(img.getAttribute("loading")).toBe("lazy");
  });

  it("does not expose a withheld image or hint a preload", () => {
    const page = card(undefined, true);
    expect(page.querySelector("img, link[as=image]")).toBeNull();
    expect(page.body.textContent).toContain("Pending review");
  });
});

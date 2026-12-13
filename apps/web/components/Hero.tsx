import { getPathname } from "@/i18n/navigation";
import { SearchIcon } from "./icons";
import { useLocale, useTranslations } from "next-intl";
import { HERO_IMAGE } from "@/lib/styles";
import { webpSrcSet } from "@/lib/images";
import Button from "./ui/Button";
import WallpaperImage from "./WallpaperImage";

/**
 * Homepage hero. The primary CTA leads to the free gallery (browsing and
 * downloading need no account); the secondary CTA jumps to curated collections.
 * No copy promises free or unlimited AI generation.
 *
 * The full-bleed artwork is the page's LCP element: it renders at the
 * viewport width, so the srcset lets phones fetch a ~45KB 640px WebP
 * instead of the 769KB desktop original (still the <img src> fallback).
 */
export default function Hero() {
  const t = useTranslations("hero");
  const gallery = useTranslations("gallery");
  const locale = useLocale();

  return (
    <section id="top" className="relative flex min-h-[min(78svh,44rem)] items-center overflow-hidden">
      <div className="absolute inset-0">
        <WallpaperImage
          src={HERO_IMAGE}
          alt=""
          gradient="from-violet-950 via-purple-950 to-black"
          eager
          priority
          srcSet={webpSrcSet(HERO_IMAGE)}
          sizes="100vw"
          className="animate-hero-zoom h-full w-full object-cover"
        />
        {/* Calm areas for text: darken left column and blend into the page below. */}
        <div className="absolute inset-0 bg-gradient-to-b from-black/80 via-black/40 to-[#050308]" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/35 to-transparent" />
      </div>

      <div className="relative mx-auto w-full max-w-6xl px-6 pb-12 pt-28 md:pb-16 md:pt-32">
        <p
          className="animate-fade-up mb-6 inline-flex items-center gap-3 text-xs font-medium uppercase tracking-[0.25em] text-violet-300"
          style={{ animationDelay: "100ms" }}
        >
          <span className="h-px w-8 bg-gradient-to-r from-violet-400 to-transparent" />
          {t("eyebrow")}
        </p>

        <h1
          className="animate-fade-up max-w-4xl text-balance text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl"
          style={{ animationDelay: "220ms" }}
        >
          {t("titleLine1")}{" "}
          <br />
          <span className="bg-gradient-to-r from-violet-300 via-fuchsia-300 to-violet-300 bg-clip-text text-transparent">
            {t("titleLine2")}
          </span>
        </h1>

        <p
          className="animate-fade-up mt-6 max-w-2xl text-lg leading-relaxed text-zinc-300 md:text-xl"
          style={{ animationDelay: "360ms" }}
        >
          {t("subtitle")}
        </p>

        <form
          action={getPathname({ locale, href: "/wallpapers" })}
          method="get"
          role="search"
          className="mt-6 flex max-w-lg items-center rounded-full border border-white/20 bg-black/45 pl-5 focus-within:border-violet-300"
        >
          <input
            name="q"
            type="search"
            maxLength={80}
            placeholder={gallery("searchPlaceholder")}
            aria-label={gallery("searchAria")}
            className="min-w-0 flex-1 bg-transparent py-3 text-base text-white outline-none placeholder:text-zinc-400"
          />
          <button type="submit" aria-label={gallery("searchAria")} className="rounded-full p-3.5 text-violet-200 hover:text-white">
            <SearchIcon className="h-5 w-5" />
          </button>
        </form>
        <div
          className="animate-fade-up mt-6 flex flex-wrap items-center gap-3"
          style={{ animationDelay: "500ms" }}
        >
          <Button href="/wallpapers" size="lg" prefetch={false}>
            {t("ctaExplore")}
          </Button>
          <a
            href="#collections"
            className="rounded-full border border-white/20 bg-white/5 px-6 py-3.5 text-sm font-medium text-zinc-100 backdrop-blur transition hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-violet-400"
          >
            {t("ctaCollections")}
          </a>
        </div>

        <p
          className="animate-fade-up mt-4 text-sm text-zinc-300"
          style={{ animationDelay: "640ms" }}
        >
          {t("footnote")}
        </p>
      </div>
    </section>
  );
}

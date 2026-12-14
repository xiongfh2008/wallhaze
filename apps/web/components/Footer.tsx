import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { CLARITY_ENABLED } from "@/lib/analytics-consent";
import AnalyticsChoice from "./AnalyticsChoice";
import FooterYear from "./FooterYear";
import PlaceholderLink from "./PlaceholderLink";
import { submissionMailto } from "@/lib/community";

interface FooterLink {
  label: string;
  /** Real destination when implemented; null renders a restricted entry. */
  href: string | null;
}

/**
 * Global footer. Content-page destinations (FAQ, About, Contact, Privacy,
 * Terms) are real pages since FE09 — the legal pages are effective and
 * indexable.
 */
export default function Footer() {
  const t = useTranslations("footer");
  const tCommon = useTranslations("common");
  const tools = useTranslations("wallpaperTools");
  const live = useTranslations("liveGallery");
  const detail = useTranslations("detail");

  const COLUMNS: Array<{ title: string; links: FooterLink[] }> = [
    {
      title: t("product"),
      links: [
        { label: t("exploreGallery"), href: "/wallpapers" },
        { label: live("title"), href: "/live-wallpapers" },
        { label: tools("hubTitle"), href: "/wallpaper-tools" },
        { label: t("resizer"), href: "/wallpaper-resizer" },
        { label: tools("sizeTitle"), href: "/wallpaper-size" },
        { label: detail("setupGuide"), href: "/wallpaper-guide" },
        { label: live("guideTitle"), href: "/live-wallpaper-guide" },
        { label: tools("gradientTitle"), href: "/gradient-wallpaper-generator" },
        { label: tools("solidTitle"), href: "/solid-color-wallpaper-generator" },
        { label: t("aiStudio"), href: "/studio" },
        { label: t("pricing"), href: "/pricing" },
        { label: t("submitWallpaper"), href: submissionMailto() },
        { label: t("popularStyles"), href: "/#styles" },
        { label: t("howItWorks"), href: "/#how-it-works" },
      ],
    },
    {
      title: t("company"),
      links: [
        { label: t("faq"), href: "/faq" },
        { label: t("about"), href: "/about" },
        { label: t("contact"), href: "/contact" },
        { label: t("help"), href: "/help" },
        { label: t("community"), href: "/community" },
      ],
    },
    {
      title: t("legal"),
      links: [
        { label: t("privacy"), href: "/privacy" },
        { label: t("terms"), href: "/terms" },
        { label: t("acceptableUse"), href: "/acceptable-use" },
      ],
    },
  ];


  return (
    <footer className="border-t border-white/10 bg-black/60">
      <div className="mx-auto max-w-6xl px-6 py-14 md:py-16">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <Link href="/" className="inline-block">
              {/* eslint-disable-next-line @next/next/no-img-element -- static SVG brand asset */}
              <img
                src="/wallhaze-logo-dark.svg"
                alt="WallHaze"
                width={550}
                height={142}
                className="h-7 w-auto"
              />
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-zinc-400">
              {t("tagline")}
            </p>
          </div>

          {COLUMNS.map((column) => (
            <nav key={column.title} aria-label={column.title}>
              <h3 className="text-sm font-semibold text-zinc-200">
                {column.title}
              </h3>
              <ul className="mt-4 space-y-3">
                {column.links.map((link) => (
                  <li key={link.label}>
                    {link.href ? (
                      link.href.startsWith("mailto:") ? (
                        <a
                          href={link.href}
                          className="text-sm text-zinc-400 transition-colors hover:text-white"
                        >
                          {link.label}
                        </a>
                      ) : (
                        <Link
                          href={link.href}
                          className="text-sm text-zinc-400 transition-colors hover:text-white"
                        >
                          {link.label}
                        </Link>
                      )
                    ) : (
                      <PlaceholderLink
                        className="text-sm text-zinc-400 transition-colors hover:text-white"
                        title={tCommon("comingSoon")}
                      >
                        {link.label}
                      </PlaceholderLink>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        {CLARITY_ENABLED && <AnalyticsChoice />}
        <div className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-6 text-xs text-zinc-400 md:flex-row">
          <p>
            © <FooterYear /> {t("rights")}
          </p>
          <p>{t("madeFor")}</p>
        </div>
      </div>
    </footer>
  );
}

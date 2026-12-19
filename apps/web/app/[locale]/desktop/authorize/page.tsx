import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { pageMetadata } from "@/lib/seo";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import DesktopAuthorizePanel from "@/components/auth/DesktopAuthorizePanel";

/**
 * /desktop/authorize — browser-side consent for the WallHaze Desktop
 * Authorization Code + PKCE flow. The desktop app opens this page with its
 * challenge and state; a signed-in user approves and the page redirects back
 * through wallhaze-desktop://login with a single-use code. Account-private:
 * excluded from search indexes.
 */
const AUTHORIZE_PATH = "/desktop/authorize";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "meta" });
  return pageMetadata({
    locale,
    path: AUTHORIZE_PATH,
    title: t("desktopAuthorizeTitle"),
    description: t("desktopAuthorizeDescription"),
    noindex: true,
  });
}

export default async function DesktopAuthorizePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (hasLocale(routing.locales, locale)) {
    setRequestLocale(locale);
  }
  const t = await getTranslations("desktop");

  return (
    <div className="relative flex min-h-dvh flex-1 flex-col overflow-x-clip">
      <Header />
      <main className="mx-auto w-full max-w-2xl flex-1 px-6 pb-20 pt-28 md:pt-32">
        <p className="inline-flex items-center gap-3 text-xs font-medium uppercase tracking-[0.25em] text-violet-300">
          <span className="h-px w-8 bg-gradient-to-r from-violet-400 to-transparent" />
          {t("eyebrow")}
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight md:text-4xl">
          {t("title")}
        </h1>
        <p className="mt-3 leading-relaxed text-zinc-400">{t("subtitle")}</p>
        <div className="mt-8">
          <DesktopAuthorizePanel />
        </div>
      </main>
      <Footer />
    </div>
  );
}

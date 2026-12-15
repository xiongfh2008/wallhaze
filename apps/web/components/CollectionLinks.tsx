import { DEVICE_ORDER } from "@/lib/media";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { getCollectionWallpapers, WALLPAPER_COLLECTIONS } from "@/lib/collections";

/** Real links in the initial HTML, including for visitors without JavaScript. */
export default function CollectionLinks({ showDevices = false }: { showDevices?: boolean }) {
  const devices = useTranslations("devices");
  const t = useTranslations("collections");
  return (
    <nav id="collections" aria-label={t("browseLabel")} className="scroll-mt-24 space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-2 w-full text-sm font-medium text-zinc-300 sm:w-auto">{t("browseLabel")}</h2>
        {WALLPAPER_COLLECTIONS.map((item) => (
          <Link
            key={item.slug}
            href={`/wallpapers/collections/${item.slug}`}
            prefetch={false}
            className="rounded-full border border-violet-400/25 bg-violet-400/5 px-3.5 py-2 text-sm text-violet-200 transition hover:border-violet-300/60 hover:bg-violet-500/15"
          >
            {t(`${item.slug}.title`)}
            <span className="ml-2 text-xs tabular-nums text-zinc-400">
              {getCollectionWallpapers(item).length}
            </span>
          </Link>
        ))}
      </div>
      {showDevices && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
          <h2 className="font-medium text-zinc-300">{t("byDevice")}</h2>
          {DEVICE_ORDER.map((device) => (
            <Link key={device} href={WALLPAPER_COLLECTIONS.some((c) => c.device === device) ? `/wallpapers/collections/${device}` : `/wallpapers?device=${device}`} prefetch={false} className="text-violet-300 hover:underline">
              {devices(device)}
            </Link>
          ))}
          <Link href="/wallpapers?q=1920x1080" prefetch={false} className="text-violet-300 hover:underline">
            1920 × 1080
          </Link>
          <Link href="/wallpaper-resizer" prefetch={false} className="text-violet-300 hover:underline">
            {t("resize")}
          </Link>
        </div>
      )}
    </nav>
  );
}

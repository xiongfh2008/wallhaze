import { Link } from "@/i18n/navigation";
import { getTranslations } from "next-intl/server";
import StillCreationPrice from "@/components/StillCreationPrice";
import { DEVICE_ORDER } from "@/lib/media";
import { deviceCreationHref } from "@/lib/studio/device-creation";

export default async function DeviceCreationLinks({ artwork }: { artwork: string }) {
  const t = await getTranslations("detail");
  const d = await getTranslations("devices");
  const links = DEVICE_ORDER.flatMap(device => {
    const target = deviceCreationHref(artwork, device);
    return target ? [{ device, ...target }] : [];
  });
  if (!links.length) return null;
  return <section className="mt-5 space-y-2 rounded-xl border border-white/10 p-3">
    <h2 className="text-sm font-medium text-zinc-200">{t(links[0].mode === "similar" ? "similarWithCredits" : "styleWithCredits")}</h2>
    <StillCreationPrice />
    <div className="flex flex-wrap gap-2">
      {links.map(({ device, href, mode }) => <Link key={device} href={href} data-create-mode={mode}
        prefetch={false} className="min-h-10 rounded-full border border-violet-400/30 px-3 py-2 text-xs text-violet-200 hover:bg-white/10">
        {d(device)}
      </Link>)}
    </div>
  </section>;
}

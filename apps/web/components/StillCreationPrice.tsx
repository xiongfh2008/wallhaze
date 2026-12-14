"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { apiRequest } from "@/lib/api/client";
import type { CreditsPricing } from "@/lib/api/credits";
import { publicStillCreationPrice } from "@/lib/studio/public-price";

export default function StillCreationPrice() {
  const t = useTranslations("detail");
  const [price, setPrice] = useState<number | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    void apiRequest<CreditsPricing>("/v1/credits/pricing", { signal: controller.signal, timeoutMs: 4500 }).then(result => {
      if (!controller.signal.aborted && result.ok) setPrice(publicStillCreationPrice(result.data));
    }).catch(() => {});
    return () => controller.abort();
  }, []);
  return <p className="text-xs text-zinc-400">
    {price === null ? <Link href="/pricing" prefetch={false} className="text-violet-300 underline">{t("seePricing")}</Link>
      : t("price", { count: price })}
  </p>;
}

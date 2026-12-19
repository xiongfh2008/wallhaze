"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { loginHref } from "@/lib/auth/return-to";
import { authAdapter } from "@/lib/api/auth";
import { apiRequest } from "@/lib/api/client";

/**
 * Desktop authorization consent (browser side of the desktop Authorization
 * Code + PKCE flow). The desktop app opens this page with its PKCE challenge
 * and state; a signed-in user approves, the API mints a single-use code, and
 * the page hands `code` + the untouched `state` back through the
 * wallhaze-desktop://login protocol redirect. No token ever touches the URL.
 */

const CHALLENGE_PATTERN = /^[A-Za-z0-9_-]{43,128}$/;
const STATE_PATTERN = /^[A-Za-z0-9_.-]{16,128}$/;

export default function DesktopAuthorizePanel() {
  const t = useTranslations("desktop");
  const challenge = useMemo(() => {
    if (typeof window === "undefined") return null;
    const raw = new URLSearchParams(window.location.search).get("challenge");
    return raw && CHALLENGE_PATTERN.test(raw) ? raw : null;
  }, []);
  const state = useMemo(() => {
    if (typeof window === "undefined") return null;
    const raw = new URLSearchParams(window.location.search).get("state");
    return raw && STATE_PATTERN.test(raw) ? raw : null;
  }, []);

  const [phase, setPhase] = useState<
    | "loading"
    | "bad-request"
    | "signed-out"
    | "ready"
    | "approved"
    | "failed"
  >("loading");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!challenge || !state) {
      setPhase("bad-request");
      return;
    }
    let cancelled = false;
    void (async () => {
      const session = await authAdapter.getSession();
      if (cancelled) return;
      if (!session.ok) {
        setPhase("failed");
        return;
      }
      setPhase(session.data ? "ready" : "signed-out");
    })();
    return () => {
      cancelled = true;
    };
  }, [challenge, state]);

  const approve = async () => {
    if (busy || !challenge) return;
    setBusy(true);
    setError(null);
    const response = await apiRequest<{
      code?: string;
      redirectUri?: string;
    }>("/v1/auth/desktop/authorize", {
      method: "POST",
      body: { challenge },
    });
    if (!response.ok) {
      setBusy(false);
      setPhase("failed");
      setError(response.failure.kind);
      return;
    }
    const body = response.data;
    if (
      typeof body.code !== "string" ||
      body.code.length < 32 ||
      typeof body.redirectUri !== "string" ||
      !/^wallhaze-desktop:\/\/login$/.test(body.redirectUri)
    ) {
      setBusy(false);
      setPhase("failed");
      return;
    }
    const url = new URL(body.redirectUri);
    url.searchParams.set("code", body.code);
    if (state) url.searchParams.set("state", state);
    setPhase("approved");
    window.location.href = url.toString();
  };

  if (phase === "loading") {
    return <p className="text-sm text-zinc-400">{t("checking")}</p>;
  }
  if (phase === "bad-request") {
    return (
      <div className="rounded-2xl border border-red-400/30 bg-red-500/10 p-5">
        <p className="font-medium text-zinc-100">{t("badRequestTitle")}</p>
        <p className="mt-2 text-sm text-zinc-400">{t("badRequestBody")}</p>
      </div>
    );
  }
  if (phase === "signed-out") {
    return (
      <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-5">
        <p className="font-medium text-zinc-100">{t("signInTitle")}</p>
        <p className="mt-2 text-sm text-zinc-400">{t("signInBody")}</p>
        <a
          className="mt-4 inline-block rounded-full bg-violet-500 px-5 py-2 text-sm font-medium text-white"
          href={`${loginHref("/desktop/authorize")}`}
        >
          {t("signInAction")}
        </a>
      </div>
    );
  }
  if (phase === "failed") {
    return (
      <div className="rounded-2xl border border-red-400/30 bg-red-500/10 p-5">
        <p className="font-medium text-zinc-100">{t("failedTitle")}</p>
        {error ? <p className="mt-1 text-xs text-zinc-500">{error}</p> : null}
      </div>
    );
  }
  if (phase === "approved") {
    return (
      <div className="rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-5">
        <p className="font-medium text-zinc-100">{t("approvedTitle")}</p>
        <p className="mt-2 text-sm text-zinc-400">{t("approvedBody")}</p>
      </div>
    );
  }
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-5">
      <p className="font-medium text-zinc-100">{t("consentTitle")}</p>
      <p className="mt-2 text-sm leading-relaxed text-zinc-400">
        {t("consentBody")}
      </p>
      <button
        type="button"
        onClick={approve}
        disabled={busy}
        className="mt-4 inline-flex items-center gap-2 rounded-full bg-violet-500 px-5 py-2 text-sm font-medium text-white disabled:opacity-60"
      >
        {t("consentAction")}
      </button>
    </div>
  );
}

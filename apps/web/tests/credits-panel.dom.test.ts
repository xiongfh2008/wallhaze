/**
 * DOM-level tests for the Credits panel's checkout gate (R07/PSP).
 *
 * The panel must enable the buy button ONLY when the backend reports a real
 * checkout provider, and must never fabricate a balance when signed out.
 * Adapters are mocked in-process; no network is possible.
 *
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";

const state = vi.hoisted(() => ({
  checkoutAvailable: true,
  signedIn: true,
  orders: [] as Array<{id:string,status:string,amountMinorUnits:number,createdAt:string,currency:string,packageId:string}>,
  syncOrder: vi.fn(),
  wallet: vi.fn(),
}));

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children }: { href: string; children?: ReactNode }) =>
    createElement("a", { href }, children),
}));

vi.mock("@/lib/api/auth", () => ({
  AUTH_SERVICES_CONFIGURED: true,
  authAdapter: {
    getSession: async () =>
      state.signedIn
        ? {
            ok: true,
            data: {
              user: { id: "u", email: "u@example.test", displayName: null, avatarUrl: null },
              expiresAt: null,
            },
          }
        : { ok: true, data: null },
  },
}));

vi.mock("@/lib/api/credits", () => ({
  CREDIT_WALLET_SERVICES_CONFIGURED: true,
  creditsAdapter: {
    getWallet: state.wallet,
    syncOrder: state.syncOrder,
    listCreditPackages: async () => ({
      ok: true,
      data: [{ id: "starter", credits: 100, priceMinorUnits: 500, currency: "USD", label: "Starter" }],
    }),
    listCreditTransactions: async () => ({ ok: true, data: [] }),
    listPaymentOrders: async () => ({ ok: true, data: [...state.orders] }),
    getPricing: async () => ({
      ok: true,
      data: {
        creditsPerGeneration: 10,
        costBoundMicros: 4_000_000,
        paymentProvider: state.checkoutAvailable ? "waffo" : "mock",
        checkoutAvailable: state.checkoutAvailable,
      },
    }),
    createCheckout: async () => ({
      ok: true,
      data: { orderId: "o1", checkoutUrl: "https://pay.example/s1" },
    }),
  },
}));

import CreditsClient from "@/components/credits/CreditsClient";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  state.checkoutAvailable = true;
  state.signedIn = true;
  state.orders = [];
  state.syncOrder.mockReset();
  state.wallet.mockReset().mockResolvedValue({ok:true,data:{credits:42,updatedAt:null}});
  history.replaceState(null,"","/credits");
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  history.replaceState(null,"","/");
  vi.unstubAllGlobals();
});

async function render(): Promise<void> {
  await act(async () => {
    root.render(createElement(CreditsClient, { locale: "en" }));
  });
  // Allow the parallel adapter promises to resolve and re-render.
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe("Credits panel checkout gate", () => {
  it("shows the backend balance and enables buying when checkout is available", async () => {
    await render();
    // The overview shows the real available balance, not a static key.
    expect(container.textContent).toContain("availableCredits");
    expect(container.textContent).toContain("42");
    const buttons = [...container.querySelectorAll("button")];
    const buy = buttons.find((b) => b.textContent?.includes("checkoutButton"));
    expect(buy).toBeTruthy();
    expect(buy?.disabled).toBe(false);
  });

  it("keeps buying disabled when the backend has no real provider", async () => {
    state.checkoutAvailable = false;
    await render();
    const buttons = [...container.querySelectorAll("button")];
    const buy = buttons.find((b) => b.textContent?.includes("checkoutButton"));
    expect(buy).toBeTruthy();
    expect(buy?.disabled).toBe(true);
    expect(container.textContent).toContain("checkoutBlockedBody");
  });

  it("shows the sign-in prompt (no balance) when signed out", async () => {
    state.signedIn = false;
    await render();
    expect(container.textContent).toContain("signInPromptTitle");
    expect(container.textContent).not.toContain("balanceValue");
  });
});

describe("verified checkout return", () => {
  const order = { id:"order-1", status:"pending", amountMinorUnits:900, currency:"USD", packageId:"starter", createdAt:"2026-12-14T12:00:00Z" };
  beforeEach(() => {
    state.orders = [order];
    history.replaceState(null, "", "/credits?order=order-1&status=paid");
  });
  it.each(["failed", "canceled", "refunded", "disputed"])("uses the account's %s state even with a paid query", async status=>{
    state.orders=[{...order,status}];
    await render();
    expect(container.querySelector('[role="status"]')?.textContent).toContain("orderStatus."+status);
    expect(container.textContent).not.toContain("orderPaid");
    expect(state.syncOrder).not.toHaveBeenCalled();
  });
  it("refreshes wallet for an already-applied webhook without counting a second sync",async()=>{
    const events:unknown[]=[];
    vi.stubGlobal("dataLayer", events);
    state.wallet.mockResolvedValueOnce({ok:true,data:{credits:42}}).mockResolvedValueOnce({ok:true,data:{credits:142}});
    state.syncOrder.mockImplementationOnce(async()=>{
      state.orders=[{...order,status:"paid"}];
      return {ok:true,data:{order:state.orders[0],applied:false}};
    });
    await render();
    expect(state.syncOrder).toHaveBeenCalledOnce();
    expect(container.textContent).toContain("orderPaid");
    expect(container.textContent).toContain("142");
    expect(JSON.stringify(events)).not.toContain("checkout_sync_applied");
  });
  it.each(["timeout","wrong-order","network"])("leaves %s unconfirmed instead of reporting a charge or pending result",async kind=>{
    if(kind==="timeout") state.syncOrder.mockRejectedValueOnce(new Error("timeout"));
    else state.syncOrder.mockResolvedValueOnce(kind==="network"?{ok:false}:{ok:true,data:{applied:true,order:{...order,id:"other",status:"paid"}}});
    await render();
    expect(container.textContent).toContain("orderUnverified");
    expect(container.textContent).not.toContain("orderPaid");
    expect(container.textContent).not.toContain("orderStillPending");
  });
  it("does not post an arbitrary return hint or echo its contents",async()=>{
    state.orders=[];
    history.replaceState(null,"","/credits?order=private-string&status=paid");
    await render();
    expect(state.syncOrder).not.toHaveBeenCalled();
    expect(container.textContent).toContain("orderUnverified");
    expect(container.textContent).not.toMatch(/private-string|orderPaid/);
  });
  it("reports pending then refreshes a paid order even when the webhook applied it first",async()=>{
    state.syncOrder.mockResolvedValueOnce({ok:true,data:{order,applied:false}});
    await render();
    expect(container.textContent).toContain("orderStillPending");
    state.orders=[{...order,status:"paid"}];
    state.syncOrder.mockResolvedValueOnce({ok:true,data:{order:state.orders[0],applied:false}});
    const refresh=[...container.querySelectorAll("button")].find(el=>el.textContent==="orderRefresh")!;
    await act(async()=>refresh.click());
    expect(container.textContent).not.toContain("orderStillPending");
    expect(container.textContent).toContain("orderPaid");
    expect(state.wallet).toHaveBeenCalledTimes(2);
  });
});

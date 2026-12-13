/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from "vitest";
import { fromChatGPT, recordArrival, trackGalleryEvent } from "@/lib/gallery-events";

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

describe("gallery analytics", () => {
  it("recognizes ChatGPT visits without matching misleading domains", () => {
    expect(fromChatGPT("?utm_source=chatgpt.com", "")).toBe(true);
    expect(fromChatGPT("", "https://chatgpt.com/c/example")).toBe(true);
    expect(fromChatGPT("", "https://chatgpt.com.example.org/")).toBe(false);
    expect(fromChatGPT("?q=chatgpt.com", "")).toBe(false);
  });

  it("reports one landing path without forwarding search or referral text", () => {
    const dataLayer: object[] = [];
    vi.stubGlobal("dataLayer", dataLayer);
    window.history.replaceState(null, "", "/wallpapers?utm_source=chatgpt.com&q=private");
    recordArrival("/wallpapers");
    recordArrival("/studio");
    expect(dataLayer).toEqual([{
      event: "chatgpt_arrival", landing_page: "/wallpapers", surface: "gallery", language: "",
    }]);
  });

  it("does not double-count Google events or block an action on analytics errors", () => {
    const gtag = vi.fn();
    const dataLayer: object[] = [];
    vi.stubGlobal("gtag", gtag);
    vi.stubGlobal("dataLayer", dataLayer);
    trackGalleryEvent("download_click", { surface: "detail", wallpaper_id: "sakura-nights" });
    expect(gtag).toHaveBeenCalledTimes(1);
    expect(dataLayer).toHaveLength(0);
    gtag.mockImplementation(() => { throw new Error("offline"); });
    expect(() => trackGalleryEvent("download_click", { surface: "gallery" })).not.toThrow();
  });
});

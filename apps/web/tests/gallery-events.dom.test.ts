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
      event: "chatgpt_arrival", landing_page: "/wallpapers", surface: "gallery", language: "", source: "chatgpt",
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

describe("outbound promotion measurement", () => {
  it("keeps source attribution through navigation without arbitrary query data", async () => {
    vi.resetModules();
    const events = await import("@/lib/gallery-events");
    const dataLayer: object[] = [];
    const clarity = vi.fn();
    vi.stubGlobal("dataLayer", dataLayer);
    vi.stubGlobal("clarity", clarity);
    window.history.replaceState(null, "", "/wallpapers/b2-cyber-alley-cat?utm_source=PINTEREST&utm_campaign=phone_wallpapers_w01&utm_content=private&q=private");
    events.recordArrival("/wallpapers/b2-cyber-alley-cat");
    window.history.replaceState(null, "", "/studio");
    events.recordArrival("/studio");
    for (const result of ["downloaded", "opened", "failed"] as const) {
      events.trackDownloadResult(result, { surface: "detail", wallpaper_id: "b2-cyber-alley-cat" });
    }
    expect(dataLayer).toMatchObject([
      { event: "social_arrival", source: "pinterest", campaign: "phone_wallpapers_w01" },
      { event: "download_started", source: "pinterest" },
      { event: "download_opened", source: "pinterest" },
      { event: "download_failed", source: "pinterest" },
    ]);
    expect(clarity).toHaveBeenCalledWith("set", "wallhaze_source", "pinterest");
    expect(JSON.stringify([dataLayer, clarity.mock.calls])).not.toContain("private");
  });

  it("retains ChatGPT source for tool exports within the same document", async () => {
    vi.resetModules();
    const events = await import("@/lib/gallery-events");
    const dataLayer: object[] = [];
    vi.stubGlobal("dataLayer", dataLayer);
    window.history.replaceState(null, "", "/gradient-wallpaper-generator?utm_source=chatgpt.com");
    events.recordArrival("/gradient-wallpaper-generator");
    window.history.replaceState(null, "", "/credits");
    events.trackGalleryEvent("checkout_started", { surface: "credits" });
    expect(dataLayer).toMatchObject([{ event: "chatgpt_arrival", source: "chatgpt", surface: "tools" }, { event: "checkout_started", source: "chatgpt" }]);
  });

  it("does not match spoofed or unknown social sources", async () => {
    const { socialSource } = await import("@/lib/gallery-events");
    expect(socialSource("", "https://bsky.app/profile/name")).toBe("bluesky");
    expect(socialSource("?utm_source=bluesky", "")).toBe("bluesky");
    expect(socialSource("", "https://pin.it/example")).toBe("pinterest");
    expect(socialSource("", "https://bsky.app.example.org/")).toBeNull();
    expect(socialSource("?utm_source=anything", "")).toBeNull();
  });
});

describe("video funnel event privacy", () => {
  it("keeps the public ID and media type, not URLs or query content", async () => {
    vi.resetModules();
    const events=await import("@/lib/gallery-events");
    const dataLayer: object[]=[];
    vi.stubGlobal("dataLayer",dataLayer);
    window.history.replaceState(null,"","/live-wallpapers/haunted-manor?utm_source=chatgpt.com&prompt=private-text");
    events.recordArrival("/live-wallpapers/haunted-manor");
    events.trackGalleryEvent("live_preview_play",{surface:"detail",wallpaper_id:"haunted-manor",media_type:"video"});
    events.trackGalleryEvent("live_download_click",{surface:"detail",wallpaper_id:"haunted-manor",media_type:"video"});
    events.trackGalleryEvent("topup_intent",{surface:"studio",media_type:"video"});
    expect(dataLayer).toMatchObject([
      {event:"chatgpt_arrival",surface:"detail",source:"chatgpt"},
      {event:"live_preview_play",media_type:"video",wallpaper_id:"haunted-manor"},
      {event:"live_download_click",media_type:"video"},
      {event:"topup_intent",media_type:"video"},
    ]);
    expect(JSON.stringify(dataLayer)).not.toContain("private-text");
  });
});

it("accepts controlled live campaigns and the matching public slug only", async () => {
  vi.resetModules();
  const events = await import("@/lib/gallery-events");
  const dataLayer: object[] = [];
  vi.stubGlobal("dataLayer", dataLayer);
  window.history.replaceState(null,"","/live-wallpapers/haunted-manor?utm_source=bluesky&utm_campaign=live_wallpapers_w01&utm_content=haunted-manor");
  events.recordArrival("/live-wallpapers/haunted-manor");
  expect(dataLayer).toMatchObject([{event:"social_arrival",source:"bluesky",campaign:"live_wallpapers_w01",campaign_content:"haunted-manor"}]);
});

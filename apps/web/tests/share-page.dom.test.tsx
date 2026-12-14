/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import SharePage from "@/components/SharePage";

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
const url = "https://wallhaze.com/zh/wallpapers/b2-magic-forest-well";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

describe("sharing a public wallpaper", () => {
  it("copies the localized canonical instead of the current browser URL", async () => {
    window.history.replaceState(null, "", "/zh/wallpapers/b2-magic-forest-well?q=private&utm_source=bluesky");
    const writeText = vi.fn();
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    const page = render(<SharePage title="Well" url={url} surface="detail" />);
    fireEvent.click(page.getByRole("button", { name: "share" }));
    await page.findByText("copied");
    expect(writeText).toHaveBeenCalledWith(url);
  });

  it("respects a cancelled native sheet without modifying the clipboard", async () => {
    const writeText = vi.fn();
    const share = vi.fn().mockRejectedValue(new DOMException("Cancelled", "AbortError"));
    vi.stubGlobal("navigator", { share, clipboard: { writeText } });
    const page = render(<SharePage title="Well" url={url} surface="detail" />);
    fireEvent.click(page.getByRole("button"));
    await waitFor(() => expect(share).toHaveBeenCalledWith({ title: "Well", url }));
    expect(writeText).not.toHaveBeenCalled();
    expect(page.queryByRole("textbox")).toBeNull();
  });

  it("offers a selectable link if the clipboard is unavailable", async () => {
    vi.stubGlobal("navigator", {});
    const page = render(<SharePage title="Well" url={url} surface="detail" />);
    fireEvent.click(page.getByRole("button"));
    const field = await page.findByRole("textbox") as HTMLInputElement;
    expect(field.value).toBe(url);
    expect(field.readOnly).toBe(true);
  });
});

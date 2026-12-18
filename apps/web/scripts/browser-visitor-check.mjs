// Run against the local vinext preview on port 3100. Use the same Playwright
// installation as browser-release-check.mjs. No network traffic leaves localhost.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.WALLHAZE_PLAYWRIGHT || "playwright");
const base = "http://127.0.0.1:3100";
const browser = await chromium.launch({
  headless: true,
  ...(process.env.WALLHAZE_BROWSER_CHANNEL ? { channel: process.env.WALLHAZE_BROWSER_CHANNEL } : {}),
});

const mode = { aspectRatios: ["16:9", "9:16", "1:1"], durations: [3, 4, 5], creditsByDuration: { 3: 40, 4: 50, 5: 60 } };
const pricing = {
  studioPublic: true, videoPublic: true, creditsPerGeneration: 5, generationMode: "live", paused: false,
  video: { available: true, modes: { text_to_video: mode, image_to_video: mode } },
};
const failures = [];
async function visitor(width, height, studio = false) {
  const context = await browser.newContext({
    viewport: { width, height }, locale: "en-US", serviceWorkers: "block",
    hasTouch: width < 1100, isMobile: width < 700, permissions: ["clipboard-read", "clipboard-write"],
  });
  await context.route("**/*", route => {
    const url = new URL(route.request().url());
    if (/\/v1\/(generations|payments)\//.test(url.pathname)) failures.push(url.pathname);
    if (url.origin === base || ["blob:", "data:"].includes(url.protocol)) return route.continue();
    if (studio && url.pathname === "/v1/credits/pricing") {
      return route.fulfill({ json: pricing, headers: {
        "Access-Control-Allow-Origin": base, "Access-Control-Allow-Credentials": "true",
      } });
    }
    return route.abort();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  page.on("pageerror", error => failures.push(error.message));
  async function open(path) {
    const response = await page.goto(base + path, { waitUntil: "domcontentloaded", timeout: 30000 });
    assert.equal(response?.status(), 200);
    await page.locator("main:visible h1").first().waitFor();
  }
  async function copy(label) {
    await page.getByRole("button", { name: label, exact: true }).click();
    await page.waitForFunction(() => /Link copied|链接已复制/.test(document.body.innerText));
    const url = new URL(await page.evaluate(() => navigator.clipboard.readText()));
    assert.equal(url.hostname, "wallhaze.com");
    return url.pathname + url.search;
  }
  return { context, page, open, copy };
}

async function filters() {
  const { context, page, open, copy } = await visitor(1348, 926);
  const gallery = page.locator("[data-gallery]:visible");
  const cards = gallery.locator('a[href*="/wallpapers/"]:visible');
  const paths = () => cards.evaluateAll(links => links.map(a => a.pathname));
  await open("/zh/wallpapers?q=星际之门&utm_source=private");
  await gallery.getByRole("button", { name: "清除搜索", exact: true }).click();
  await gallery.getByRole("button", { name: "手机", exact: true }).click();
  for (const value of ["blue", "night", "dreamy", "name"]) {
    await gallery.locator("#gallery-options select").filter({ has: page.locator('option[value="' + value + '"]') }).selectOption(value);
  }
  const expected = await paths();
  assert.equal(expected.length, 2);
  const shared = await copy("分享结果");
  assert(!shared.includes("private"));
  for (const back of ["browser", "link"]) {
    await cards.first().click();
    await page.waitForURL("**" + expected[0]);
    const link = page.locator('main:visible a[href*="/wallpapers?"]').first();
    await link.waitFor();
    if (back === "browser") await page.goBack();
    else await link.click();
    await cards.first().waitFor();
    await page.waitForFunction(() => document.activeElement?.matches("[data-gallery] a"));
    assert.deepEqual(await paths(), expected);
  }
  await open(shared);
  await page.waitForFunction(() => document.querySelector("#wallpaper-sort")?.value === "name");
  assert.deepEqual(await paths(), expected);
  await open("/zh/wallpapers?media=static");
  await gallery.getByRole("button", { name: "加载更多" }).click();
  const later = cards.nth(87);
  const path = await later.getAttribute("href");
  await later.click();
  await page.waitForURL("**" + path);
  await page.goBack();
  await page.waitForFunction(href => {
    const card = document.activeElement;
    const box = card?.getBoundingClientRect();
    return card?.getAttribute("href") === href && box.top < innerHeight && box.bottom > 64;
  }, path);
  assert.equal(new URL(page.url()).searchParams.get("page"), "2");
  console.log("PASS gallery filters, sharing and return to a later card");
  await context.close();
}

async function freeMedia(width, height) {
  const { page, open, context } = await visitor(width, height);
  if (width < 700) {
    await open("/wallpapers?q=anime");
    const gallery = page.locator("[data-gallery]:visible");
    await gallery.locator('input[value="anime"]').waitFor();
    await gallery.getByRole("button", { name: "Phone", exact: true }).click();
    const cards = gallery.locator('a[href*="/wallpapers/"]:visible');
    assert.equal(await cards.count(), 14);
    const card = await cards.first().boundingBox();
    assert(Math.min(card.height, height - card.y) >= 160);
    await open("/wallpapers/sakura-nights");
    const download = page.getByRole("button", { name: /^Download original/ });
    const rect = await download.boundingBox();
    assert(rect.height >= 44 && rect.y + rect.height <= height);
    await page.getByRole("button", { name: "Full-screen preview" }).tap();
    await page.getByRole("dialog").waitFor();
    await page.goBack();
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    assert(page.url().endsWith("/wallpapers/sakura-nights"));
  }
  await open("/wallpapers?media=live");
  const gallery = page.locator("[data-gallery]:visible");
  await gallery.locator('a[download][data-download-ready=true]').first().waitFor();
  await gallery.getByRole("button", { name: "Phone", exact: true }).click();
  assert.equal(await gallery.locator("video").count(), 0);
  await gallery.getByRole("button", { name: /landscape videos/ }).click();
  const files = gallery.locator("a[download]");
  assert.equal(await files.count(), 6);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  for (const file of await files.all()) {
    const href = await file.getAttribute("href");
    assert.match(href, /^\/videos\/live-demos\/[a-z0-9-]+\.mp4$/);
    const [d] = await Promise.all([page.waitForEvent("download"), file.click()]);
    assert.equal(await d.failure(), null);
    assert((await readFile(await d.path())).equals(await readFile("public" + href)), href);
  }
  console.log("PASS free MP4 originals", width, height);
  await context.close();
}

async function studioLinks() {
  const { context, page, open } = await visitor(1348, 926, true);
  for (const id of ["haunted-manor", "sakura-night-anime", "seoul-neon-rain", "mecha-awakening", "interstellar-frontier", "dragon-realm"]) {
    await open("/zh/studio?media=video&demo=" + id);
    const select = page.locator("#live-demo-select");
    await select.waitFor();
    assert.equal(await select.inputValue(), id);
    const video = page.locator("main video:visible");
    assert((await video.getAttribute("poster")).includes(id));
    assert.equal(await video.getAttribute("aria-label"), await select.locator("option:checked").innerText());
    await page.getByRole("button", { name: "播放视频", exact: true }).click();
    await page.waitForFunction(id => [...document.querySelectorAll("video")].some(v =>
      v.src.endsWith("/" + id + ".mp4") && !v.paused && v.currentTime > 0.1 && Math.abs(v.duration - 4.3) < 0.1), id);
  }
  await page.getByText(/输出目标 · 桌面 · 16:9/).waitFor();
  await page.getByRole("button", { name: /静态壁纸.*图片/ }).first().click();
  assert(!/media=|demo=/.test(page.url()));
  await page.reload();
  await page.getByRole("button", { name: /静态壁纸.*图片/, pressed: true }).waitFor();
  for (const height of [1440, 1080]) {
    await page.evaluate(h => localStorage.setItem("wallhaze:studio:size:v1", JSON.stringify({
      device: "phone", ratio: h === 1440 ? "3:4" : "1:1", presetId: null, custom: { width: 1080, height: h },
    })), height);
    await open("/zh/studio?wallpaper=sakura-nights&variant=reference&device=phone&ratio=9%3A16&ref=%2Fimages%2Fwallpapers%2Fsakura-nights.jpg");
    await page.getByText(/忠于原作 · 手机 · 9:16/).first().waitFor();
    await page.getByText(/目标尺寸.*1080 × 1920/).first().waitFor();
  }
  console.log("PASS six playable demos, static tab and reference size (mock pricing only)");
  await context.close();
}

try {
  await filters();
  for (const [width, height] of [[1348, 926], [768, 1024], [412, 915], [393, 852]]) await freeMedia(width, height);
  await studioLinks();
  assert.deepEqual(failures, []);
} finally { await browser.close(); }

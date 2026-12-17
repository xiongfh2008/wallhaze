// Real Chromium release checks. Only local preview traffic; no production API.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.WALLHAZE_PLAYWRIGHT || "playwright");
const base = "http://127.0.0.1:3100";
const evidence = process.env.WALLHAZE_BROWSER_EVIDENCE || join(tmpdir(), "wallhaze-browser-evidence");
await mkdir(evidence, { recursive: true });
const browser = await chromium.launch({ headless: true, ...(process.env.WALLHAZE_BROWSER_CHANNEL ? { channel: process.env.WALLHAZE_BROWSER_CHANNEL } : {}) });
const context = await browser.newContext({ locale: "en-US", viewport: { width: 390, height: 844 }, acceptDownloads: true, serviceWorkers: "block" });
await context.route("**/*", route => {
  const url = new URL(route.request().url());
  return url.origin === base || ["blob:", "data:"].includes(url.protocol) ? route.continue() : route.abort();
});
const page = await context.newPage();
page.setDefaultTimeout(15000);
let step = "initial";
async function open(path) {
  const response = await page.goto(base + path, { waitUntil: "domcontentloaded", timeout: 60000 });
  assert.equal(response?.status(), 200, path);
  await page.locator("main h1").first().waitFor();
}
async function download(button) {
  const [file] = await Promise.all([page.waitForEvent("download", { timeout: 20000 }), button.click()]);
  assert.equal(await file.failure(), null);
  return readFile(await file.path());
}
async function decode(bytes) {
  return page.evaluate(async b64 => {
    const raw = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([raw]));
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width; canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(bitmap, 0, 0);
    return { width: bitmap.width, height: bitmap.height,
      left: Array.from(ctx.getImageData(0, 0, 1, 1).data),
      right: Array.from(ctx.getImageData(bitmap.width - 1, bitmap.height - 1, 1, 1).data) };
  }, bytes.toString("base64"));
}
try {
  for (const locale of ["en", "zh", "ja", "ko", "es", "fr", "de"]) {
    const prefix = locale === "en" ? "" : "/" + locale;
    const messages = JSON.parse(await readFile("messages/" + locale + ".json", "utf8"));
    for (const [path, title] of [
      ["/wallpaper-tools", messages.wallpaperTools.hubTitle],
      ["/wallpaper-size", messages.wallpaperTools.sizeTitle],
      ["/solid-color-wallpaper-generator", messages.wallpaperTools.solidTitle],
      ["/gradient-wallpaper-generator", messages.wallpaperTools.gradientTitle],
      ["/wallpaper-resizer", messages.resizer.title],
      ["/live-wallpapers", messages.liveGallery.title],
      ["/wallpapers/collections/space", messages.collections.space.title],
      ["/wallpapers/collections/nature", messages.collections.nature.title],
      ["/wallpapers/collections/dark", messages.collections.dark.title],
      ["/wallpapers/collections/tablet", messages.collections.tablet.title],
      ["/wallpapers/collections/1920x1080", messages.collections["1920x1080"].title],
    ]) {
      step = locale + path;
      await open(prefix + path);
      assert.equal((await page.locator("main h1").first().innerText()).trim(), title);
      assert.equal(await page.locator("html").getAttribute("lang"), locale === "zh" ? "zh-CN" : locale);
      assert.equal(await page.locator('head link[rel="canonical"]').getAttribute("href"), "https://wallhaze.com" + prefix + path);
      assert.equal(await page.locator('head link[rel="alternate"][hreflang]').count(), 8);
    }
    step = locale + " reviewed portrait metadata";
    const portrait = "lantern-lane-christmas-tree-h8b4f7feae8";
    const copy = messages.galleryWallpapers[portrait];
    await open(prefix + "/wallpapers/" + portrait);
    assert.equal(await page.title(), copy.seoTitle);
    assert.equal(await page.locator('head meta[name="description"]').getAttribute("content"), copy.seoDescription);
    assert.equal(await page.locator("main h1").first().innerText(), copy.title);
    assert.equal(await page.locator('main img[src*="' + portrait + '"]').first().getAttribute("alt"), copy.alt);
    console.log("PASS localized pages", locale);
  }
  // Locale negotiation uses the previous locale cookie. Reset it before English-only interactions.
  await context.clearCookies();
  step = "homepage discovery links";
  await open("/");
  const liveSection=page.locator("main #featured-live");
  await liveSection.waitFor();
  assert.ok(await liveSection.locator('a[href="/live-wallpapers"]').count()>=1);
  assert.equal(await liveSection.locator("video").count(),0);
  for(const slug of ["nature","dark"]) assert.ok(await page.locator('main a[href="/wallpapers/collections/'+slug+'"]').count()>=1);
  console.log("PASS homepage curated and live gallery entry points");
  step = "solid export and input validation";
  await open("/solid-color-wallpaper-generator");
  assert.equal(await page.locator("html").getAttribute("lang"), "en");
  const hex = page.locator('main input[type="text"][maxlength="7"]').first();
  const pngButton = page.getByRole("button", { name: "Download PNG", exact: true });
  // A server-rendered input may be visible before the React handlers hydrate.
  // Prove a controlled state update, with bounded retries, rather than reading
  // the SSR attribute immediately after an input event.
  let invalid = false;
  for (let attempt = 0; attempt < 3 && !invalid; attempt++) {
    await hex.fill("#123456");
    await hex.fill("bad");
    invalid = await page.waitForFunction(() => document.querySelector('main input[type="text"][maxlength="7"]')?.getAttribute("aria-invalid") === "true", null, { timeout: 3000 }).then(() => true, () => false);
  }
  assert.equal(invalid, true, "invalid HEX must update the controlled field");
  await page.waitForFunction(() => [...document.querySelectorAll("main button")].some(b => b.textContent?.trim() === "Download PNG" && b.disabled));
  assert.equal(await pngButton.isDisabled(), true);
  await hex.fill("#123456");
  await page.locator('main input[type="number"]').nth(0).fill("128");
  await page.locator('main input[type="number"]').nth(1).fill("192");
  const png = await download(pngButton);
  const solid = await decode(png);
  assert.deepEqual(solid, { width: 128, height: 192, left: [18,52,86,255], right: [18,52,86,255] });
  await page.screenshot({ path: evidence + "/solid-mobile.png", fullPage: true });
  console.log("PASS actual PNG pixels and invalid input");
  step = "gradient export";
  await open("/gradient-wallpaper-generator");
  const colors=page.locator('main input[type="text"][maxlength="7"]');
  const sizes=page.locator('main input[type="number"]');
  // Controlled invalid state proves hydration before submitting export.
  let hydrated=false;
  for(let attempt=0;attempt<3&&!hydrated;attempt++){
    await colors.nth(0).fill("#ff0000");
    await colors.nth(0).fill("bad");
    hydrated=await page.waitForFunction(()=>document.querySelector('main input[type="text"][maxlength="7"]')?.getAttribute("aria-invalid")==="true",null,{timeout:3000}).then(()=>true,()=>false);
  }
  assert.equal(hydrated,true,"Gradient input must hydrate");
  await colors.nth(0).fill("#ff0000");
  await colors.nth(1).fill("#0000ff");
  await sizes.nth(0).fill("128");
  await sizes.nth(1).fill("192");
  await page.waitForFunction(()=>{const n=[...document.querySelectorAll('main input[type="number"]')];return n[0]?.value==="128"&&n[1]?.value==="192";});
  const gradient = await decode(await download(page.getByRole("button", { name: "Download PNG", exact: true })));
  assert.equal(gradient.width, 128); assert.equal(gradient.height, 192);
  assert.notDeepEqual(gradient.left, gradient.right);
  console.log("PASS actual gradient PNG");
  step = "local crop and clock exclusion";
  await open("/wallpaper-resizer?w=128&h=192");
  await page.locator('main input[type="file"]').setInputFiles({ name: "fixture.png", mimeType: "image/png", buffer: png });
  const jpgButton = page.getByRole("button", { name: "Download JPG · 128 × 192", exact: true });
  await page.locator("main canvas").waitFor();
  const clock = page.getByRole("checkbox", { name: "Preview lock screen clock" });
  await clock.check();
  const withClock = await download(jpgButton);
  await clock.uncheck();
  const withoutClock = await download(jpgButton);
  assert.deepEqual(withClock, withoutClock, "Clock must not alter exported JPG");
  const crop = await decode(withoutClock);
  assert.equal(crop.width, 128); assert.equal(crop.height, 192);
  await page.screenshot({ path: evidence + "/crop-mobile.png", fullPage: true });
  console.log("PASS local image crop and clock-free export");
  step = "desktop detail original and Studio link";
  await page.setViewportSize({ width: 1440, height: 900 });
  await open("/wallpapers/b2-magic-forest-well");
  const original = page.getByRole("button", { name: /^Download original · \d+ × \d+$/ });
  // Playwright waits for the real client-ready button; the server shell is
  // deliberately disabled. Preserve the actual byte and digest assertions.
  let originalBytes;
  try {
    originalBytes = await download(original);
  } catch (error) {
    console.error("ORIGINAL_DOWNLOAD_DIAGNOSTICS", await original.evaluate(b=>({disabled:b.disabled,text:b.textContent,documentReady:document.readyState,status:[...document.querySelectorAll('[role="status"],[role="alert"]')].map(n=>n.textContent).slice(0,8)})).catch(()=>null));
    throw error;
  }
  assert.equal(originalBytes.length, 250074);
  assert.equal(createHash("sha256").update(originalBytes).digest("hex"), "e759ea1e55ec110ddbf8527038e47f01d95ee5e8b05310d65e2faa6af0b0744d");
  console.log("PASS exact original file SHA256");
  await page.locator("#file-facts-title").waitFor();
  const facts=await page.locator("#file-facts-title").locator("..").innerText();
  assert.ok(facts.includes("PNG")||facts.includes("JPEG")||facts.includes("WebP"));
  const nodes=await page.locator('script[type="application/ld+json"]').evaluateAll(elements=>elements.flatMap(e=>{try{return [JSON.parse(e.textContent||"")].flat();}catch{return [];}}));
  const image=nodes.find(n=>n["@type"]==="ImageObject");assert.ok(image&&image.encodingFormat&&image.contentUrl);
  console.log("PASS public image file facts and structured metadata");
  step = "device creation links and unavailable price";
  for (const [label, device, ratio] of [["Phone", "phone", "9:16"], ["Tablet", "tablet", "3:4"], ["Desktop", "desktop", "16:9"]]) {
    const link = page.locator("main a[data-create-mode]").filter({ hasText: new RegExp("^" + label + "$") });
    const url = new URL(await link.getAttribute("href"), base);
    assert.equal(url.pathname, "/studio");
    assert.equal(url.searchParams.get("device"), device);
    assert.equal(url.searchParams.get("ratio"), ratio);
  }
  assert.ok(await page.getByRole("link", { name: "See AI creation prices", exact: true }).count() >= 1);
  console.log("PASS per-device Studio handoff and pricing fallback");
  const animate = page.getByRole("link", { name: "Animate this wallpaper · Credits required", exact: true });
  const motionUrl = new URL(await animate.getAttribute("href"), base);
  assert.equal(motionUrl.pathname, "/studio");
  assert.equal(motionUrl.searchParams.get("media"), "video");
  assert.equal(motionUrl.searchParams.get("art"), "b2-magic-forest-well");
  step = "Studio navigation";
  const studioLink = page.locator("main a[data-create-mode]").first();
  const href = await studioLink.getAttribute("href");
  assert.ok(href?.startsWith("/studio?"), "Expected Studio handoff");
  await page.screenshot({ path: evidence + "/detail-desktop.png", fullPage: true });
  await studioLink.click();
  await page.waitForURL("**/studio?**");
  await page.locator("#ai-coming-soon-title").waitFor({ state: "visible" });
  console.log("PASS original download and Studio navigation");
  step = "live wallpaper gallery playback and MP4 download";
  const mp4Requests = [];
  const observeMp4 = request => {
    if (new URL(request.url()).pathname.endsWith(".mp4")) mp4Requests.push(request.url());
  };
  page.on("request", observeMp4);
  await open("/live-wallpapers");
  assert.equal(await page.locator("main article").count(), 6);
  assert.equal(await page.locator("main video").count(), 6);
  const video = page.locator("main video").first();
  assert.equal(await video.evaluate(v => v.paused), true);
  const mp4Link = page.locator("main article").first().getByRole("link", { name: "Download MP4", exact: true });
  await mp4Link.waitFor();
  page.off("request", observeMp4);
  assert.deepEqual(mp4Requests, [], "The gallery must not preload MP4s");
  assert.equal(await page.locator('main video[preload="none"][loop][playsinline]').count(), 6);
  const grid = page.locator('main[data-page="live-gallery"]');
  const group = key => grid.locator(`nav a[href="#${key}"]`);
  const firstSave = grid.locator("article").first().locator("button[aria-pressed]");
  await firstSave.click();
  await grid.locator('article button[aria-pressed="true"]').waitFor();
  await group("anime").click();
  await grid.locator('nav a[href="#anime"][aria-current=true]').waitFor();
  assert.equal(await grid.locator("article:visible").count(), 2);
  assert.equal(await grid.locator('[data-live-group="anime"] article:visible').count(), 2);
  await group("all").click();
  await mp4Link.waitFor();
  assert.equal(await firstSave.getAttribute("aria-pressed"), "true");
  await firstSave.click();
  await grid.locator('article button[aria-pressed="true"]').waitFor({ state: "detached" });
  console.log("PASS poster-only gallery, categories and inline bookmark");
  const mp4 = await download(mp4Link);
  assert.ok(mp4.length > 100000);
  assert.equal(mp4.subarray(4, 8).toString("ascii"), "ftyp");
  assert.equal(createHash("sha256").update(mp4).digest("hex"),
    createHash("sha256").update(await readFile("public/videos/live-demos/haunted-manor.mp4")).digest("hex"));
  console.log("PASS original MP4 download");
  const card = page.locator("main article").first();
  const play = card.getByRole("button", {name:"Play video", exact:true});
  let started = false;
  for (let attempt=0; attempt<3 && !started; attempt++) {
    if (await video.evaluate(v => !!v.error)) break;
    if (await video.evaluate(v => v.paused) && await play.isVisible()) await play.click();
    started = await page.waitForFunction(() => {const v=document.querySelector("main video");return v && !v.paused && v.currentTime > 0;}, null, {timeout:7000}).then(()=>true,()=>false);
  }
  if (!started) console.error("VIDEO_DIAGNOSTICS", await video.evaluate(v=>({src:v.currentSrc, error:v.error?.message, code:v.error?.code, readyState:v.readyState, networkState:v.networkState, h264:v.canPlayType('video/mp4; codecs="avc1.42E01E"'),paused:v.paused,currentTime:v.currentTime})));
  assert.equal(started,true,"The real MP4 must play");
  await card.getByRole("button", {name:"Pause video",exact:true}).click();
  await page.waitForFunction(()=>document.querySelector("main video")?.paused === true);
  await play.click();
  await page.waitForFunction(() => document.querySelector("main video")?.paused === false);
  await group("future").click();
  await grid.locator('nav a[href="#future"][aria-current=true]').waitFor();
  await page.waitForFunction(() => document.querySelector("main video")?.paused === true);
  await group("all").click();
  await mp4Link.waitFor();
  assert.equal(await grid.locator("article:visible").count(), 6);
  await page.screenshot({ path: evidence + "/live-desktop.png", fullPage: true });
  console.log("PASS live wallpaper playback and real MP4");
  step = "live detail and setup guide";
  await page.getByRole("link", {name:"Haunted Manor",exact:true}).click();
  await page.waitForURL("**/live-wallpapers/haunted-manor");
  await page.getByRole("heading",{level:1,name:/Haunted Manor/}).waitFor();
  assert.equal(await page.locator('head link[rel="canonical"]').getAttribute("href"),"https://wallhaze.com/live-wallpapers/haunted-manor");
  const currentDetail = page.locator('main[data-page="live-detail"]:visible');
  await currentDetail.waitFor();
  assert.equal(await currentDetail.locator("video:visible").count(),1);
  assert.equal(await page.locator("main article:visible").count(),0,"Previous gallery must not remain visible");
  step = "live bookmark toggle";
  const saveLive = currentDetail.getByRole("button", {name:"Save wallpaper",exact:true});
  await saveLive.click();
  const removeLive = currentDetail.getByRole("button", {name:"Remove from saved",exact:true});
  await removeLive.waitFor();
  assert.equal(await removeLive.getAttribute("aria-pressed"),"true");
  await removeLive.click();
  await saveLive.waitFor();
  assert.equal(await saveLive.getAttribute("aria-pressed"),"false");
  console.log("PASS live bookmark toggle");
  await currentDetail.getByRole("link",{name:"How to set a live wallpaper",exact:true}).click();
  await page.waitForURL("**/live-wallpaper-guide");
  await page.getByRole("heading",{level:1,name:"How to set a live wallpaper"}).waitFor();
  const currentGuide=page.locator('main[data-page="live-guide"]:visible');
  await currentGuide.waitFor();
  for (const id of ["windows","mac","android","ios"]) { const link=currentGuide.locator("#"+id+" a"); await link.waitFor(); assert.equal(await link.count(),1); }
  console.log("PASS live detail and platform setup guide");
  for (const locale of ["en","zh","ja","ko","es","fr","de"]) {
    const prefix=locale==="en"?"":"/"+locale;
    const messages=JSON.parse(await readFile("messages/"+locale+".json","utf8"));
    for (const [route,title] of [["/live-wallpapers/haunted-manor",messages.liveGallery.detailTitle.replace("{name}",messages.liveGallery["haunted-manor"])],["/live-wallpaper-guide",messages.liveGallery.guideTitle]]) {
      step=locale+route;
      await open(prefix+route);
      assert.equal((await page.locator("main h1").first().innerText()).trim(),title);
      assert.equal(await page.locator('head link[rel="canonical"]').getAttribute("href"),"https://wallhaze.com"+prefix+route);
      assert.equal(await page.locator('head link[rel="alternate"][hreflang]').count(),8);
    }
  }
  console.log("PASS seven-language detail and guide metadata");
  step="video SEO raw HTML and XML";
  const xml=await context.request.get(base+"/video-sitemap.xml");
  assert.equal(xml.status(),200);assert.match(xml.headers()["content-type"],/xml/);
  const body=await xml.text();assert.equal((body.match(/<video:video>/g)||[]).length,42);assert.ok(body.includes("https://wallhaze.com/zh/live-wallpapers/haunted-manor"));
  const html=await context.request.get(base+"/zh/live-wallpapers/haunted-manor");
  assert.equal(html.status(),200);const raw=await html.text();assert.ok(raw.includes("VideoObject")&&raw.includes("https://wallhaze.com/videos/live-demos/haunted-manor.mp4"));
  console.log("PASS raw video sitemap and structured data");

  step = "local public downloads, retry, deletion and clear";
  // The preceding raw /zh request set the language cookie. Retain local
  // storage and start this cross-language check with the English route.
  await context.clearCookies();
  await open("/my-creations");
  const history = page.locator("#downloads");
  const entries = history.getByRole("listitem");
  const stillRow = entries.filter({ has: page.locator('a[href="/wallpapers/b2-magic-forest-well"]') });
  const movieRow = entries.filter({ has: page.locator('a[href="/live-wallpapers/haunted-manor"]') });
  await stillRow.first().waitFor();
  await movieRow.first().waitFor();
  assert.equal(await history.getByText("Download started", { exact: true }).count(), 2);
  const retry = row => download(row.first().getByRole("button", {name:"Download again", exact:true}));
  assert.deepEqual(await retry(stillRow), originalBytes);
  assert.deepEqual(await retry(movieRow), mp4);
  assert.equal(await entries.count(), 4);
  await movieRow.first().getByRole("button", {name:/^Remove/}).click();
  await open("/zh/my-creations");
  await history.locator("li").first().waitFor();
  assert.equal(await entries.count(), 3);
  page.once("dialog", dialog => dialog.dismiss());
  await history.getByRole("button", {name:"清空记录",exact:true}).click();
  assert.equal(await entries.count(), 3);
  page.once("dialog", dialog => dialog.accept());
  await history.getByRole("button", {name:"清空记录",exact:true}).click();
  await history.getByText("还没有下载记录。").waitFor();
  assert.equal(await page.evaluate(() => localStorage.getItem("wallhaze.public-downloads.v1")), null);
  console.log("PASS public download history and image/video retry bytes");
} catch (error) {
  console.error("FAIL", step, error);
  await page.screenshot({ path: evidence + "/failure.png", fullPage: true }).catch(() => {});
  throw error;
} finally {
  await browser.close();
}

/**
 * Desktop-client generation surface:
 * - GET /v1/generation/styles — the public style catalog (ids/labels only).
 * - The desktop attestation value on write-guarded generation routes.
 *
 * No network: mock providers only; every request is app.inject().
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { createMemoryDatabase, type Database } from "../src/db/database.js";
import { MemoryStorage } from "../src/business/storage.js";
import { createMockVideoProviders } from "../src/modules/generation/video.providers.js";
import { credit } from "../src/business/wallet.js";
import { WALLPAPER_STYLES } from "../src/catalog/styles.js";

const WEB = {
  "x-wallhaze-client": "web",
  "content-type": "application/json",
  origin: "https://web.example",
};
const DESKTOP = { "x-wallhaze-client": "desktop", "content-type": "application/json" };

describe("GET /v1/generation/styles (public)", () => {
  let db: Database;
  let cleanup: (() => Promise<void>) | null = null;

  beforeEach(async () => {
    db = await createMemoryDatabase();
  });
  afterEach(async () => {
    await cleanup?.();
    await db.close();
  });

  async function boot() {
    const { app } = await buildApp({
      env: { CORS_ALLOWED_ORIGINS: "https://web.example", STUDIO_PUBLIC_ENABLED: "1" },
      database: db,
      storage: new MemoryStorage(),
      generationMode: "mock",
      videoProviders: createMockVideoProviders(),
    });
    cleanup = async () => app.close();
    return app;
  }

  it("returns every enabled style with id/label/category/media types and no prompt material", async () => {
    const app = await boot();
    const res = await app.inject({ method: "GET", url: "/v1/generation/styles" });
    expect(res.statusCode).toBe(200);
    const body = res.json() as { styles: Array<Record<string, unknown>> };
    const enabled = WALLPAPER_STYLES.filter((s) => s.enabled !== false);
    expect(body.styles).toHaveLength(enabled.length);
    const raw = JSON.stringify(body);
    // Server-only composition material must never reach a client.
    expect(raw).not.toContain("promptTemplate");
    expect(raw).not.toContain("negativePrompt");
    expect(raw).not.toContain("videoPromptTemplate");
    for (const style of body.styles) {
      expect(typeof style.id).toBe("string");
      expect((style.id as string).length).toBeGreaterThan(0);
      expect(typeof style.label).toBe("string");
      expect(Array.isArray(style.supportedMediaTypes)).toBe(true);
      const found = WALLPAPER_STYLES.find((s) => s.id === style.id);
      expect(found, String(style.id)).toBeTruthy();
      // disabled entries are omitted, never served
      expect(found?.enabled).not.toBe(false);
      expect(Object.hasOwn(style, "promptTemplate")).toBe(false);
    }
    await app.close();
    cleanup = null;
  });

  it("exposes the video-capable marker that mirrors the API default", async () => {
    const app = await boot();
    const res = await app.inject({ method: "GET", url: "/v1/generation/styles" });
    const body = res.json() as {
      styles: Array<{ id: string; supportedMediaTypes: string[] }>;
    };
    const anime = body.styles.find((s) => s.id === "anime");
    expect(anime).toBeTruthy();
    expect(anime?.supportedMediaTypes).toEqual(["image", "video"]);
    await app.close();
    cleanup = null;
  });
});

describe("desktop attestation on generation writes", () => {
  let db: Database;
  let cleanup: (() => Promise<void>) | null = null;

  beforeEach(async () => {
    db = await createMemoryDatabase();
  });
  afterEach(async () => {
    await cleanup?.();
    await db.close();
  });

  async function boot() {
    const { app } = await buildApp({
      env: { CORS_ALLOWED_ORIGINS: "https://web.example", STUDIO_PUBLIC_ENABLED: "1" },
      database: db,
      storage: new MemoryStorage(),
      generationMode: "mock",
      videoProviders: createMockVideoProviders(),
      userDailyCostLimitMicros: 20_000_000,
    });
    cleanup = async () => app.close();
    return app;
  }

  /** Sign-up, then reuse the session token as a desktop bearer. */
  async function signUpBearer(app: Awaited<ReturnType<typeof boot>>) {
    const res = await app.inject({
      method: "POST",
      url: "/v1/auth/signup",
      headers: WEB,
      payload: {
        email: `desktop-${Date.now()}-${Math.random()}@example.test`,
        password: "example-password-long",
      },
    });
    expect(res.statusCode).toBe(200);
    const token = res.cookies.find((c) => c.name === "wh_session")?.value ?? "";
    expect(token.length).toBeGreaterThan(0);
    const user = (
      await db.query<{ id: string }>("SELECT id FROM users ORDER BY created_at DESC LIMIT 1")
    ).rows[0];
    await db.transaction((tx) => credit(tx, user.id, 100, `seed-${user.id}`, "test"));
    return { authorization: `Bearer ${token}` };
  }

  const imageJobBody = {
    prompt: "a serene mountain lake at dawn wallpaper",
    styleId: "mountain-lake",
    device: "desktop",
    aspectRatio: "16:9",
  };

  it("accepts x-wallhaze-client: desktop with a bearer session (no Origin)", async () => {
    const app = await boot();
    const { authorization } = await signUpBearer(app);
    const res = await app.inject({
      method: "POST",
      url: "/v1/generations/jobs",
      headers: { ...DESKTOP, authorization, "idempotency-key": "desktop-job-1" },
      payload: imageJobBody,
    });
    expect(res.statusCode).toBe(202);
    expect(res.json()).toMatchObject({ status: "queued", mediaType: "image" });
    await app.close();
    cleanup = null;
  });

  it("still rejects a desktop-tagged request without a session", async () => {
    const app = await boot();
    const res = await app.inject({
      method: "POST",
      url: "/v1/generations/jobs",
      headers: { ...DESKTOP, "idempotency-key": "desktop-job-2" },
      payload: imageJobBody,
    });
    expect(res.statusCode).toBe(401);
    await app.close();
    cleanup = null;
  });

  it("rejects a bearer request without any attestation header", async () => {
    const app = await boot();
    const { authorization } = await signUpBearer(app);
    const res = await app.inject({
      method: "POST",
      url: "/v1/generations/jobs",
      headers: { "content-type": "application/json", authorization, "idempotency-key": "desktop-job-3" },
      payload: imageJobBody,
    });
    expect(res.statusCode).toBe(403);
    await app.close();
    cleanup = null;
  });
});

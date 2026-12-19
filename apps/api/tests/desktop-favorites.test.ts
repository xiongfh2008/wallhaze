import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { createMemoryDatabase, type Database } from "../src/db/database.js";
import { migrate } from "../src/db/migrate.js";
import { MemoryStorage } from "../src/business/storage.js";
import {
  FAVORITES_PER_USER_LIMIT,
  FAVORITES_SYNC_BATCH_LIMIT,
  addFavorite,
  listFavorites,
  removeFavorite,
  syncFavorites,
} from "../src/business/favorites.js";

describe("shared wallpaper favorites (web + desktop)", () => {
  let db: Database;
  let cleanup: (() => Promise<void>) | null = null;

  beforeEach(async () => {
    db = await createMemoryDatabase();
    await migrate(db);
  });
  afterEach(async () => {
    await cleanup?.();
    await db.close();
  });

  type App = Awaited<ReturnType<typeof buildApp>>["app"];
  async function boot(): Promise<App> {
    const { app } = await buildApp({
      env: { CORS_ALLOWED_ORIGINS: "https://web.example" },
      database: db,
      storage: new MemoryStorage(),
    });
    cleanup = async () => app.close();
    return app;
  }

  const WEB = {
    "x-wallhaze-client": "web",
    "content-type": "application/json",
    origin: "https://web.example",
  };

  async function signUp(app: App, email: string) {
    const res = await app.inject({
      method: "POST",
      url: "/v1/auth/signup",
      headers: WEB,
      payload: { email, password: "example-password-long" },
    });
    expect(res.statusCode).toBe(200);
    return res.cookies;
  }

  function cookieHeader(cookies: Array<{ name: string; value: string }>) {
    return cookies.map((c) => `${c.name}=${c.value}`).join("; ");
  }

  /** Full desktop interop path: consent with cookies, exchange with PKCE. */
  async function bearerToken(app: App, cookies: Array<{ name: string; value: string }>) {
    const verifier = Array.from({ length: 64 }, () =>
      "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_"[Math.floor(Math.random() * 64)]
    ).join("");
    const challenge = createHash("sha256").update(verifier).digest("base64url");
    const consent = await app.inject({
      method: "POST",
      url: "/v1/auth/desktop/authorize",
      headers: { ...WEB, cookie: cookieHeader(cookies) },
      payload: { challenge },
    });
    expect(consent.statusCode).toBe(200);
    const { code } = consent.json() as { code: string };
    const exchanged = await app.inject({
      method: "POST",
      url: "/v1/auth/desktop/token",
      headers: { "content-type": "application/json" },
      payload: { code, verifier },
    });
    expect(exchanged.statusCode).toBe(200);
    return (exchanged.json() as { token: string }).token;
  }

  it("WFS-01: adds, lists and tombstone-removes favorites (business level)", async () => {
    const app = await boot();
    const cookies = await signUp(app, "wfs01@example.test");
    const userId = (
      await db.query<{ id: string }>("SELECT id FROM users WHERE email='wfs01@example.test'")
    ).rows[0].id;
    const added = await addFavorite(db, userId, "seoul-neon-rain-h1", "video");
    expect(added).toMatchObject({ id: "seoul-neon-rain-h1", kind: "video", deleted: false });
    await addFavorite(db, userId, "aurora-veil-live-h2", "image");
    const list = await listFavorites(db, userId);
    expect(list.items.map((item) => item.id).sort()).toEqual(["aurora-veil-live-h2", "seoul-neon-rain-h1"]);
    await removeFavorite(db, userId, "seoul-neon-rain-h1");
    await removeFavorite(db, userId, "seoul-neon-rain-h1"); // idempotent
    const after = await listFavorites(db, userId);
    expect(after.items).toHaveLength(2);
    expect(after.items.find((item) => item.id === "seoul-neon-rain-h1")).toMatchObject({ deleted: true });
    const active = await listFavorites(db, userId);
    expect(active.items.filter((item) => !item.deleted)).toHaveLength(1);
  });

  it("WFS-02: sync applies newer client intents and skips stale ones (server time wins)", async () => {
    const app = await boot();
    const cookies = await signUp(app, "wfs02@example.test");
    const userId = (
      await db.query<{ id: string }>("SELECT id FROM users WHERE email='wfs02@example.test'")
    ).rows[0].id;
    // Server has a fresh active row.
    await addFavorite(db, userId, "server-newer", "image");
    // A stale client intent for the same id must not resurrect or clobber it.
    const stale = new Date(Date.now() - 60_000).toISOString();
    const result = await syncFavorites(db, userId, [
      { id: "server-newer", kind: "image", updatedAt: stale, deleted: true },
      { id: "client-newer", kind: "video", updatedAt: new Date().toISOString(), deleted: false },
    ], undefined);
    expect(result.applied).toBe(1);
    expect(result.skipped).toBe(1);
    const list = await listFavorites(db, userId);
    expect(list.items.find((item) => item.id === "server-newer")).toMatchObject({ deleted: false });
    expect(list.items.find((item) => item.id === "client-newer")).toMatchObject({ deleted: false, kind: "video" });
  });

  it("WFS-03: tombstones propagate incrementally and never resurrect via older intents", async () => {
    const app = await boot();
    const cookies = await signUp(app, "wfs03@example.test");
    const userId = (
      await db.query<{ id: string }>("SELECT id FROM users WHERE email='wfs03@example.test'")
    ).rows[0].id;
    const added = await addFavorite(db, userId, "tombstone-me", "image");
    const serverTime = added.updatedAt;
    await removeFavorite(db, userId, "tombstone-me");
    // Client pulls the delta since the marker: the deletion must be visible.
    const delta = await listFavorites(db, userId, new Date(serverTime));
    expect(delta.items).toHaveLength(1);
    expect(delta.items[0]).toMatchObject({ id: "tombstone-me", deleted: true });
    // An offline client re-adding with an older intent must lose.
    const stale = new Date(Date.now() - 60_000).toISOString();
    const result = await syncFavorites(db, userId, [
      { id: "tombstone-me", kind: "image", updatedAt: stale, deleted: false },
    ], undefined);
    expect(result.applied).toBe(0);
    expect(result.skipped).toBe(1);
    expect((await listFavorites(db, userId)).items.find((item) => item.id === "tombstone-me"))
      .toMatchObject({ deleted: true });
  });

  it("WFS-04: favorites never mix between accounts", async () => {
    const app = await boot();
    await signUp(app, "wfs04a@example.test");
    await signUp(app, "wfs04b@example.test");
    const a = (await db.query<{ id: string }>("SELECT id FROM users WHERE email='wfs04a@example.test'")).rows[0].id;
    const b = (await db.query<{ id: string }>("SELECT id FROM users WHERE email='wfs04b@example.test'")).rows[0].id;
    await addFavorite(db, a, "only-a", "image");
    await addFavorite(db, b, "only-b", "video");
    expect((await listFavorites(db, a)).items.map((item) => item.id)).toEqual(["only-a"]);
    expect((await listFavorites(db, b)).items.map((item) => item.id)).toEqual(["only-b"]);
    await removeFavorite(db, a, "only-a");
    expect((await listFavorites(db, b)).items.find((item) => item.id === "only-b")).toMatchObject({ deleted: false });
  });

  it("WFS-05: validation rejects bad ids, kinds, duplicates and oversized batches", async () => {
    const app = await boot();
    const cookies = await signUp(app, "wfs05@example.test");
    const userId = (
      await db.query<{ id: string }>("SELECT id FROM users WHERE email='wfs05@example.test'")
    ).rows[0].id;
    await expect(addFavorite(db, userId, "../evil", "image")).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(addFavorite(db, userId, "has space", "image")).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(addFavorite(db, userId, "ok-id", "audio")).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(addFavorite(db, userId, 12345, "image")).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(
      syncFavorites(db, userId, [
        { id: "dup", kind: "image", deleted: false },
        { id: "dup", kind: "image", deleted: false },
      ], undefined)
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(syncFavorites(db, userId, [], undefined)).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    const oversized = Array.from({ length: FAVORITES_SYNC_BATCH_LIMIT + 1 }, (_, i) => ({
      id: `bulk-${i}`, kind: "image", deleted: false,
    }));
    await expect(syncFavorites(db, userId, oversized, undefined)).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    expect((await listFavorites(db, userId)).items).toHaveLength(0);
  });

  it("WFS-06: the per-user ceiling blocks new favorites but not updates of existing ones", async () => {
    const app = await boot();
    const cookies = await signUp(app, "wfs06@example.test");
    const userId = (
      await db.query<{ id: string }>("SELECT id FROM users WHERE email='wfs06@example.test'")
    ).rows[0].id;
    const values = Array.from({ length: FAVORITES_PER_USER_LIMIT }, (_, i) =>
      `('${userId.replace(/'/g, "''")}','cap-${i}','image')`
    ).join(",");
    await db.query(
      `INSERT INTO user_wallpaper_favorites(user_id,wallpaper_id,kind) VALUES ${values}`
    );
    await expect(addFavorite(db, userId, "one-too-many", "image"))
      .rejects.toMatchObject({ code: "CONFLICT" });
    // Updating an existing active favorite never trips the ceiling.
    await expect(addFavorite(db, userId, "cap-0", "video")).resolves.toMatchObject({ kind: "video" });
  });

  it("WFS-07: HTTP surface — guest 401, cookie and bearer auth both work, desktop round trip", async () => {
    const app = await boot();
    expect((await app.inject({ method: "GET", url: "/v1/wallpapers/favorites" })).statusCode).toBe(401);
    expect((await app.inject({
      method: "POST", url: "/v1/wallpapers/favorites", headers: { "content-type": "application/json" },
      payload: { id: "x", kind: "image" },
    })).statusCode).toBe(401);
    const cookies = await signUp(app, "wfs07@example.test");
    const token = await bearerToken(app, cookies);
    const auth = { authorization: `Bearer ${token}` };
    // Desktop adds via bearer.
    const added = await app.inject({
      method: "POST",
      url: "/v1/wallpapers/favorites",
      headers: { ...auth, "content-type": "application/json" },
      payload: { id: "desktop-pick", kind: "video" },
    });
    expect(added.statusCode).toBe(200);
    expect(added.json()).toMatchObject({ id: "desktop-pick", deleted: false });
    // Bearer sync sees it; cookie session is the same identity.
    const sync = await app.inject({
      method: "POST",
      url: "/v1/wallpapers/favorites/sync",
      headers: { ...auth, "content-type": "application/json" },
      payload: { items: [{ id: "desktop-pick", kind: "video", deleted: false }], since: undefined },
    });
    expect(sync.statusCode).toBe(200);
    expect((sync.json() as { merged: { items: Array<{ id: string }> } }).merged.items.map((i) => i.id))
      .toContain("desktop-pick");
    // The web session (cookie) reads the same favorite and removes it.
    const cookieList = await app.inject({
      method: "GET", url: "/v1/wallpapers/favorites", headers: { cookie: cookieHeader(cookies) },
    });
    expect(cookieList.statusCode).toBe(200);
    expect((cookieList.json() as { items: Array<{ id: string }> }).items.map((i) => i.id)).toContain("desktop-pick");
    const removed = await app.inject({
      method: "DELETE",
      url: "/v1/wallpapers/favorites/desktop-pick",
      headers: { cookie: cookieHeader(cookies) },
    });
    expect(removed.statusCode).toBe(200);
    const bearerList = await app.inject({ method: "GET", url: "/v1/wallpapers/favorites", headers: auth });
    expect((bearerList.json() as { items: Array<{ id: string; deleted: boolean }> }).items.find((i) => i.id === "desktop-pick"))
      .toMatchObject({ deleted: true });
    // Invalid ids are rejected before touching the table.
    expect((await app.inject({
      method: "POST", url: "/v1/wallpapers/favorites", headers: { ...auth, "content-type": "application/json" },
      payload: { id: "../evil", kind: "image" },
    })).statusCode).toBe(400);
  });
});

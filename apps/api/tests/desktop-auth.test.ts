import { createHash } from "node:crypto";
import { beforeEach, afterEach, expect, it } from "vitest";
import { createMemoryDatabase, type Database } from "../src/db/database.js";
import { migrate } from "../src/db/migrate.js";
import { AuthService } from "../src/business/auth.js";
import {
  createDesktopAuthCode,
  exchangeDesktopAuthCode,
  validateChallenge,
} from "../src/business/desktop-auth.js";

let db: Database;
let auth: AuthService;

const verifier = "x".repeat(64).replace(/x/g, () => "abcdefghijklmnopqrstuvwxyz0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-_"[Math.floor(Math.random() * 64)]);
const challenge = createHash("sha256").update(verifier).digest("base64url");

beforeEach(async () => {
  db = await createMemoryDatabase();
  await migrate(db);
  auth = new AuthService(db);
});
afterEach(async () => { await db?.close(); });

it("DTA-01: issues a single-use code bound to the PKCE challenge and stores only its hash", async () => {
  const user = await auth.signUp("desktop@example.test", "long-enough-password", "1");
  const { code, expiresIn } = await createDesktopAuthCode(db, user.session.user.id, challenge);
  expect(code).toMatch(/^[A-Za-z0-9_-]{43,}$/);
  expect(expiresIn).toBe(300);
  const stored = (await db.query("SELECT code_hash,used_at FROM desktop_auth_codes")).rows[0];
  expect(stored.code_hash).not.toBe(code);
  expect(createHash("sha256").update(code).digest("hex")).toBe(stored.code_hash);
  expect(stored.used_at).toBeNull();
});

it("DTA-02: exchanges a valid code+verifier for a desktop session", async () => {
  const user = await auth.signUp("desktop@example.test", "long-enough-password", "1");
  const { code } = await createDesktopAuthCode(db, user.session.user.id, challenge);
  const issued = await exchangeDesktopAuthCode(db, code, verifier);
  expect(issued.token).toMatch(/^[A-Za-z0-9_-]{40,}$/);
  const session = await auth.session(issued.token);
  expect(session?.user.email).toBe("desktop@example.test");
  const row = (await db.query("SELECT used_at FROM desktop_auth_codes")).rows[0];
  expect(row.used_at).not.toBeNull();
});

it("DTA-03: rejects a wrong verifier, a replayed code and an expired code with one generic error", async () => {
  const user = await auth.signUp("desktop@example.test", "long-enough-password", "1");
  const { code } = await createDesktopAuthCode(db, user.session.user.id, challenge);
  await expect(exchangeDesktopAuthCode(db, code, "y".repeat(64)))
    .rejects.toMatchObject({ code: "UNAUTHENTICATED" });
  const issued = await exchangeDesktopAuthCode(db, code, verifier);
  expect(await auth.session(issued.token)).not.toBeNull();
  await expect(exchangeDesktopAuthCode(db, code, verifier))
    .rejects.toMatchObject({ code: "UNAUTHENTICATED" });
  const { code: replayable } = await createDesktopAuthCode(db, user.session.user.id, challenge);
  await db.query("UPDATE desktop_auth_codes SET expires_at=now()-interval '1 second'");
  await expect(exchangeDesktopAuthCode(db, replayable, verifier))
    .rejects.toMatchObject({ code: "UNAUTHENTICATED" });
});

it("DTA-04: validates the challenge shape and rejects malformed exchange bodies", async () => {
  expect(validateChallenge(challenge)).toBe(challenge);
  expect(() => validateChallenge("short")).toThrow();
  expect(() => validateChallenge("with space and $ymbols")).toThrow();
  await expect(exchangeDesktopAuthCode(db, undefined, verifier))
    .rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  await expect(exchangeDesktopAuthCode(db, "a".repeat(64), "short"))
    .rejects.toMatchObject({ code: "VALIDATION_ERROR" });
});

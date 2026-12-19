import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { Database } from "../db/database.js";
import { AppError } from "../errors/app-error.js";
import { issueSession } from "./auth.js";

/**
 * Desktop authorization (Authorization Code + PKCE, browser-mediated).
 *
 * See migrations/012_desktop_auth.sql for the full flow. Security properties:
 * - ONLY sha256(code) reaches the database, so a leaked database cannot
 *   redeem codes;
 * - codes are single-use (used_at) and expire after DESKTOP_CODE_TTL_SECONDS;
 * - the stored PKCE challenge (base64url S256) must match the verifier sent
 *   at exchange time, so an intercepted redirect alone cannot mint a session;
 * - challenges/verifiers are size-bounded and the comparison is constant-time.
 */

const DESKTOP_CODE_TTL_SECONDS = 5 * 60;
const CHALLENGE_PATTERN = /^[A-Za-z0-9_-]{43,128}$/;
const VERIFIER_PATTERN = /^[A-Za-z0-9_-]{43,128}$/;

interface CodeRow {
  [key: string]: unknown;
  code_hash: string;
  challenge: string;
  user_id: string;
  expires_at: Date | string;
  used_at: Date | string | null;
}

function hashCode(code: string): string {
  return createHash("sha256").update(code, "utf8").digest("hex");
}

function s256(verifier: string): string {
  return createHash("sha256").update(verifier, "utf8").digest("base64url");
}

export function validateChallenge(challenge: unknown): string {
  if (typeof challenge !== "string" || !CHALLENGE_PATTERN.test(challenge)) {
    throw new AppError(
      "VALIDATION_ERROR",
      "A base64url S256 code challenge (43-128 chars) is required"
    );
  }
  return challenge;
}

/** Issues a single-use code bound to the challenge; returns the plain code. */
export async function createDesktopAuthCode(
  db: Database,
  userId: string,
  challenge: string
): Promise<{ code: string; expiresIn: number }> {
  const code = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + DESKTOP_CODE_TTL_SECONDS * 1000);
  await db.query(
    `INSERT INTO desktop_auth_codes(code_hash,challenge,user_id,expires_at)
     VALUES($1,$2,$3,$4)`,
    [hashCode(code), challenge, userId, expiresAt]
  );
  return { code, expiresIn: DESKTOP_CODE_TTL_SECONDS };
}

/**
 * Exchanges {code, verifier} for a browser-independent desktop session.
 * Fails closed on unknown/expired/used codes and PKCE mismatches.
 */
export async function exchangeDesktopAuthCode(
  db: Database,
  rawCode: unknown,
  rawVerifier: unknown
): Promise<{ token: string; expiresAt: string }> {
  if (typeof rawCode !== "string" || rawCode.length < 32 || rawCode.length > 128) {
    throw new AppError("VALIDATION_ERROR", "A valid authorization code is required");
  }
  if (typeof rawVerifier !== "string" || !VERIFIER_PATTERN.test(rawVerifier)) {
    throw new AppError("VALIDATION_ERROR", "A valid PKCE verifier is required");
  }
  const codeHash = hashCode(rawCode);
  const row = (
    await db.query<CodeRow>(
      "SELECT code_hash,challenge,user_id,expires_at,used_at FROM desktop_auth_codes WHERE code_hash=$1",
      [codeHash]
    )
  ).rows[0];
  // Single generic failure — never reveal whether the code existed, was
  // replayed, or merely failed PKCE.
  if (!row || row.used_at !== null) {
    throw new AppError("UNAUTHENTICATED", "Authorization code is invalid or expired");
  }
  const expires =
    row.expires_at instanceof Date ? row.expires_at.getTime() : new Date(row.expires_at).getTime();
  if (expires <= Date.now()) {
    throw new AppError("UNAUTHENTICATED", "Authorization code is invalid or expired");
  }
  const expected = Buffer.from(row.challenge, "utf8");
  const actual = Buffer.from(s256(rawVerifier), "utf8");
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    throw new AppError("UNAUTHENTICATED", "Authorization code is invalid or expired");
  }
  // Claim the code first: a concurrent double-redeem updates zero rows.
  const claimed = await db.query(
    "UPDATE desktop_auth_codes SET used_at=now() WHERE code_hash=$1 AND used_at IS NULL",
    [codeHash]
  );
  if ((claimed.rowCount ?? 0) !== 1) {
    throw new AppError("UNAUTHENTICATED", "Authorization code is invalid or expired");
  }
  return issueSession(db, row.user_id);
}

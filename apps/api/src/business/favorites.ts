import type { Database } from "../db/database.js";
import { AppError } from "../errors/app-error.js";

/**
 * Shared wallpaper favorites for the web app and the WallHaze Desktop client.
 *
 * See migrations/013_user_wallpaper_favorites.sql for the schema. Security
 * and sync properties:
 * - wallpaper ids are strictly bounded tokens; kinds are closed enums, so a
 *   desktop client cannot inject arbitrary strings into rows or URLs;
 * - every stored updated_at is server time. Client timestamps only decide
 *   which side of a conflict wins (newest-wins-per-item), they are never
 *   persisted;
 * - per-user active favorites are capped, and sync batches are bounded, so a
 *   compromised or buggy client cannot flood the table;
 * - deletion is a tombstone (deleted_at) that propagates to every device and
 *   keeps un-favorites from resurrecting on an offline client;
 * - rows are keyed per user: no cross-account data can mix.
 */

const FAVORITE_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
const FAVORITE_KINDS = new Set(["image", "video"]);
export const FAVORITES_PER_USER_LIMIT = 2000;
export const FAVORITES_SYNC_BATCH_LIMIT = 500;
/** Client timestamps older than this are treated as missing (server wins ties). */
const CLIENT_TIME_MAX_AGE_MS = 90 * 24 * 60 * 60 * 1000;
/** Client timestamps slightly in the future are clock skew, not time travel. */
const CLIENT_TIME_SKEW_MS = 5 * 60 * 1000;

interface FavoriteRow {
  [key: string]: unknown;
  wallpaper_id: string;
  kind: string;
  updated_at: Date | string;
  deleted_at: Date | string | null;
}

export interface FavoriteItem {
  id: string;
  kind: string;
  updatedAt: string;
  deleted: boolean;
}

export interface FavoriteList {
  items: FavoriteItem[];
  serverTime: string;
}

export function validateFavoriteId(id: unknown): string {
  if (typeof id !== "string" || !FAVORITE_ID_PATTERN.test(id)) {
    throw new AppError("VALIDATION_ERROR", "A valid wallpaper id is required");
  }
  return id;
}

export function validateFavoriteKind(kind: unknown): "image" | "video" {
  if (typeof kind !== "string" || !FAVORITE_KINDS.has(kind)) {
    throw new AppError("VALIDATION_ERROR", "Wallpaper kind must be image or video");
  }
  return kind as "image" | "video";
}

/** Parses a client-provided ISO timestamp into a bounded comparison instant. */
function parseClientTime(value: unknown): Date {
  if (typeof value !== "string" || value.length === 0 || value.length > 35) {
    return new Date(0); // Missing or malformed: the server always wins ties.
  }
  const time = new Date(value).getTime();
  if (!Number.isFinite(time)) return new Date(0);
  const now = Date.now();
  return new Date(Math.min(Math.max(time, now - CLIENT_TIME_MAX_AGE_MS), now + CLIENT_TIME_SKEW_MS));
}

export function parseSinceQuery(value: unknown): Date | undefined {
  if (typeof value !== "string" || value.length === 0 || value.length > 35) return undefined;
  const time = new Date(value).getTime();
  return Number.isFinite(time) ? new Date(time) : undefined;
}

function toItem(row: FavoriteRow): FavoriteItem {
  const updated = row.updated_at instanceof Date ? row.updated_at : new Date(row.updated_at);
  const deleted = row.deleted_at instanceof Date ? row.deleted_at : row.deleted_at ? new Date(row.deleted_at) : null;
  return {
    id: row.wallpaper_id,
    kind: row.kind,
    updatedAt: updated.toISOString(),
    deleted: deleted !== null,
  };
}

function iso(row: Date | string): string {
  return (row instanceof Date ? row : new Date(row)).toISOString();
}

export async function listFavorites(
  db: Database,
  userId: string,
  since?: Date
): Promise<FavoriteList> {
  const rows = since
    ? (
        await db.query<FavoriteRow>(
          `SELECT wallpaper_id,kind,updated_at,deleted_at FROM user_wallpaper_favorites
           WHERE user_id=$1 AND updated_at > $2 ORDER BY updated_at ASC LIMIT 5000`,
          [userId, since]
        )
      ).rows
    : (
        await db.query<FavoriteRow>(
          `SELECT wallpaper_id,kind,updated_at,deleted_at FROM user_wallpaper_favorites
           WHERE user_id=$1 ORDER BY updated_at ASC LIMIT 5000`,
          [userId]
        )
      ).rows;
  return { items: rows.map(toItem), serverTime: iso(new Date()) };
}

export async function countActiveFavorites(db: Database, userId: string): Promise<number> {
  const row = (
    await db.query<{ total: number | string }>(
      "SELECT count(*) AS total FROM user_wallpaper_favorites WHERE user_id=$1 AND deleted_at IS NULL",
      [userId]
    )
  ).rows[0];
  return Number(row?.total ?? 0);
}

/** Applies one client intent. Server time wins when the row is newer. */
async function applyFavorite(
  db: Database,
  userId: string,
  id: string,
  kind: "image" | "video",
  clientUpdatedAt: Date,
  deleted: boolean
): Promise<void> {
  if (!deleted) {
    // Keep the per-user ceiling honest: only NEW active favorites consume it.
    const active = await countActiveFavorites(db, userId);
    const existing = (
      await db.query<{ deleted_at: Date | string | null }>(
        "SELECT deleted_at FROM user_wallpaper_favorites WHERE user_id=$1 AND wallpaper_id=$2",
        [userId, id]
      )
    ).rows[0];
    if (!existing && active >= FAVORITES_PER_USER_LIMIT) {
      throw new AppError("CONFLICT", "The favorites limit has been reached");
    }
    if (existing?.deleted_at === null) {
      // Unchanged active row: refresh nothing unless the client intent is newer.
      await db.query(
        `UPDATE user_wallpaper_favorites SET kind=$3, updated_at=now()
         WHERE user_id=$1 AND wallpaper_id=$2 AND updated_at <= $4`,
        [userId, id, kind, clientUpdatedAt]
      );
      return;
    }
    await db.query(
      `INSERT INTO user_wallpaper_favorites(user_id,wallpaper_id,kind,deleted_at)
       VALUES($1,$2,$3,NULL)
       ON CONFLICT (user_id, wallpaper_id) DO UPDATE
       SET kind=EXCLUDED.kind, deleted_at=NULL, updated_at=now()
       WHERE user_wallpaper_favorites.updated_at <= $4`,
      [userId, id, kind, clientUpdatedAt]
    );
    return;
  }
  await db.query(
    `INSERT INTO user_wallpaper_favorites(user_id,wallpaper_id,kind,deleted_at)
     VALUES($1,$2,$3,now())
     ON CONFLICT (user_id, wallpaper_id) DO UPDATE
     SET deleted_at=now(), updated_at=now()
     WHERE user_wallpaper_favorites.updated_at <= $4`,
    [userId, id, kind, clientUpdatedAt]
  );
}

/** Adds one active favorite (web UI and desktop share the same ceiling). */
export async function addFavorite(
  db: Database,
  userId: string,
  id: unknown,
  kind: unknown
): Promise<FavoriteItem> {
  await applyFavorite(db, userId, validateFavoriteId(id), validateFavoriteKind(kind), new Date(), false);
  const row = (
    await db.query<FavoriteRow>(
      "SELECT wallpaper_id,kind,updated_at,deleted_at FROM user_wallpaper_favorites WHERE user_id=$1 AND wallpaper_id=$2",
      [userId, id as string]
    )
  ).rows[0];
  return toItem(row);
}

/** Tombstones one favorite; idempotent and never resurrects newer rows. */
export async function removeFavorite(db: Database, userId: string, id: unknown): Promise<void> {
  const wallpaperId = validateFavoriteId(id);
  await applyFavorite(db, userId, wallpaperId, "image", new Date(), true);
}

export interface FavoriteSyncItem {
  id: string;
  kind: "image" | "video";
  updatedAt: Date;
  deleted: boolean;
}

/** Validates and bounds a client sync batch before any database access. */
export function validateSyncItems(value: unknown): FavoriteSyncItem[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new AppError("VALIDATION_ERROR", "A non-empty items array is required");
  }
  if (value.length > FAVORITES_SYNC_BATCH_LIMIT) {
    throw new AppError("VALIDATION_ERROR", `At most ${FAVORITES_SYNC_BATCH_LIMIT} items per sync`);
  }
  const seen = new Set<string>();
  const items: FavoriteSyncItem[] = [];
  for (const raw of value) {
    if (typeof raw !== "object" || raw === null) {
      throw new AppError("VALIDATION_ERROR", "Each sync item must be an object");
    }
    const entry = raw as Record<string, unknown>;
    const id = validateFavoriteId(entry.id);
    if (seen.has(id)) throw new AppError("VALIDATION_ERROR", "Duplicate wallpaper id in one sync batch");
    seen.add(id);
    items.push({
      id,
      kind: validateFavoriteKind(entry.kind),
      updatedAt: parseClientTime(entry.updatedAt),
      deleted: entry.deleted === true,
    });
  }
  return items;
}

export interface SyncFavoritesResult {
  merged: FavoriteList;
  applied: number;
  skipped: number;
}

/**
 * Merges a client batch (newest-wins per item) and answers with the merged
 * delta since the client's marker, so one round trip converges both sides.
 */
export async function syncFavorites(
  db: Database,
  userId: string,
  rawItems: unknown,
  rawSince: unknown
): Promise<SyncFavoritesResult> {
  const items = validateSyncItems(rawItems);
  let applied = 0;
  let skipped = 0;
  for (const item of items) {
    const before = (
      await db.query<{ updated_at: Date | string }>(
        "SELECT updated_at FROM user_wallpaper_favorites WHERE user_id=$1 AND wallpaper_id=$2",
        [userId, item.id]
      )
    ).rows[0];
    const serverTime = before ? (before.updated_at instanceof Date ? before.updated_at.getTime() : new Date(before.updated_at).getTime()) : -1;
    if (serverTime > item.updatedAt.getTime()) {
      ++skipped;
      continue;
    }
    await applyFavorite(db, userId, item.id, item.kind, item.updatedAt, item.deleted);
    ++applied;
  }
  const merged = await listFavorites(db, userId, parseSinceQuery(rawSince));
  return { merged, applied, skipped };
}

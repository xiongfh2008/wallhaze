-- 013: User wallpaper favorites shared by the web app and the desktop client.
-- The desktop client keeps device-local favorites in favorites.json and
-- synchronizes them after sign-in. Sync contract (business/favorites.ts):
-- - each row is one (user, wallpaper) favorite with a tombstone
--   (deleted_at) so un-favorites propagate to every device;
-- - updated_at is ALWAYS server time (client timestamps only decide
--   which side wins a conflict, never become the stored value);
-- - GET /v1/wallpapers/favorites?since= returns rows updated after the
--   marker for incremental pulls, including tombstones;
-- - POST /v1/wallpapers/favorites/sync merges a bounded client batch with
--   newest-wins-per-item semantics and answers with the merged delta.
CREATE TABLE IF NOT EXISTS user_wallpaper_favorites(
  user_id text NOT NULL REFERENCES users(id),
  wallpaper_id text NOT NULL,
  kind text NOT NULL CHECK(kind IN ('image','video')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  PRIMARY KEY(user_id, wallpaper_id)
);
CREATE INDEX IF NOT EXISTS user_wallpaper_favorites_user_updated
  ON user_wallpaper_favorites(user_id, updated_at DESC);

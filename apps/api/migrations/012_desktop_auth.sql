-- One-time authorization codes for the WallHaze Desktop client.
--
-- Flow (Authorization Code + PKCE, browser-mediated):
--   1. The desktop app opens the browser at /desktop/authorize carrying a
--      PKCE challenge (S256) and its own state value.
--   2. The signed-in user approves; POST /v1/auth/desktop/authorize (cookie
--      session + browser-write guards) stores sha256(code) + challenge and
--      returns the plain code, which the page hands back via the
--      wallhaze-desktop://login protocol redirect.
--   3. The desktop app exchanges {code, verifier} at
--      POST /v1/auth/desktop/token. The S256(verifier)==challenge binding
--      means an intercepted code alone is useless, and the single-use
--      constraint plus a five-minute TTL blocks replay.
--
-- Only the sha256 hash of the code is stored, mirroring auth_sessions.
CREATE TABLE IF NOT EXISTS desktop_auth_codes (
    code_hash TEXT PRIMARY KEY,
    challenge TEXT NOT NULL,
    user_id TEXT NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at TIMESTAMPTZ NOT NULL,
    used_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS desktop_auth_codes_expiry_idx
    ON desktop_auth_codes (expires_at);

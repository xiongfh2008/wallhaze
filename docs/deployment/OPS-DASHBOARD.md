# Private operations dashboard (default disabled)

The dashboard is served by the API itself at /ops/dashboard, NOT by the public localized web application. This deliberately avoids the public layout's analytics/session-replay scripts and client bundle. It has no JavaScript, third-party assets, write endpoints or user-specific records. JSON is at /ops/report.json. Both require the existing valid HttpOnly account session plus exact account UUID allowlist; email, client roles, and first-signup claims cannot grant permissions. Responses use private/no-store, noindex and restrictive CSP. No public navigation or sitemap entry.

Enable only in isolated staging first:
- OPS_DASHBOARD_ENABLED=1
- OPS_DASHBOARD_USER_IDS=<existing operator account UUID> (comma-separated exact lowercase UUIDs)
- Login to the normal web application using that existing account, then navigate to the API origin /ops/dashboard (local default http://localhost:4000/ops/dashboard). Cookie must belong to the same API host used by login; do not mix localhost and 127.0.0.1.
- The account must already exist. Obtain the UUID from your trusted database console. Never expose credentials or assign by email. Empty/malformed list disables routes. Removing an ID or disabling the flag requires restart.
- Before production: restrict the operations paths with a separate access control layer (e.g. Cloudflare Access with MFA), ensure origin cannot bypass it, explicitly bypass CDN cache, review same-site session behavior, use a dedicated operator account, verify report queries and monitor load. This PR does not deploy or configure any of those protections. Existing session auth alone is not an MFA/RBAC system.
- The reporting transaction is read-only and repeatable-read, with per-statement timeout and one concurrent report per API process. No provider calls. For least-privilege production bulk reporting, continue using the separate REPORT_DATABASE_URL CLI.
- Date range is UTC, end exclusive; defaults to 30 calendar days including today. Amounts remain separate by currency. Actual fee and profit remain unknown until settlement reconciliation. The optional fee assumptions are never saved.

## Read-only record views

Navigation includes /ops/records/users, wallets, ledger, orders, jobs. Every page shares the same server-side session/UUID guard, no-store and CSP. Pages are limited to 30 rows (up to page 1000) with exact internal ID filters and allowlisted statuses; user rows link to account-specific wallet, ledger, payment and job queries. Only explicit projected columns are displayed; no email, credential material, checkout URLs, provider payloads, prompt or reference images. No mutation endpoints or exports of personal records. Keep all /ops/* paths behind the production independent access control/MFA layer. No migration or deployment included.

# V1.7–V1.9 focused follow-up

- Video player pauses peer loops and hidden tabs; it does not auto-resume. Existing approved desktop MP4 originals remain unchanged; no new portrait media or provider calls.
- Cloud creations load subsequent server cursor pages on request; counts refer to loaded items, not server totals. Downloads of cloud videos request a fresh owner-scoped URL. Known HTTP failures or HTML error documents no longer become claimed downloads. CORS-only iframe fallback remains a browser handoff, not confirmed file save.
- Live detail pages use the existing localized canonical share control. Social attribution allows the existing phone plus desktop/tablet/live weekly campaign patterns, and a public static/live slug matching the landing route only. No social account posting, tracking IDs, private prompts or paid integrations added.
- Real approved assets, paid video verification, broader content operations and full release acceptance remain separate. No changes to prices, wallet, moderation or production.

## V1.8 local saved wallpapers

Connect the existing favorites store to cleared static details and a separate saved-wallpaper section in My Creations. No login, upload or cloud storage. Existing saved gallery IDs resolve against current gallery and rights registry; withdrawn or unknown entries remain removable but their stored URLs are never rendered. Cross-tab storage changes invalidate the cached snapshot. All seven locales supplied. Tests cover current public resolution, local toggling and cross-tab invalidation. Generated favorites are not silently migrated or displayed in this static gallery section. Final UI/browser acceptance remains pending.

## V1.9 manual promotion export

From apps/web, after verifying permission for off-site promotional reuse and image derivatives, run `npm run wallpapers:promote -- --slug light-ribbons-wide --locale en --week 03 --channel both --reviewed-for-promotion`. The slug/week are examples, not a publication instruction. Supports seven localized gallery title/alt sets; emits Pinterest 1000×1500 and Bluesky 1200×900 padded JPEG drafts, separate copy and destination URL with allowlisted UTM parameters, alt text, original/source and derivative hashes. No crop/upscale, no AI, no posts, no credentials, no public writes. Output is an ignored exclusive `promotion-drafts/` directory. Only explicitly cleared self-authored or audited Wikimedia CC0 static originals pass, with separate operator acknowledgement; owner-release-only/unknown provider rights and display-only live posters are excluded. This is not proof of external rights or current platform acceptance. Review actual asset, credit, copy and platform requirements before manual posting. Real portrait video/poster promotional rights and posting remain separate. Tests use synthetic private fixtures solely; CI runs them with the existing intake test step. No live social account integration or production deployment.

## V1.8 cloud creation restore

Cloud Create again uses a button and a 60-second, same-tab, one-use sessionStorage ticket containing only the opaque creation ID and media kind. The destination uses the existing credentialed owner-scoped getCreation endpoint; mismatched, expired, failed or unavailable records do not restore. No prompts, source IDs, result URLs or payment tokens in the destination URL. Restores validated text, style, device and ratio; video also restores recorded motion prompt and supported product duration. Provider pricing/capabilities remain authoritative. Output dimensions are not original custom-size instructions; original source mode/reference is not in this contract, so no automatic reconstruction or reuse. A localized notice explicitly asks the user to reselect source if needed. No generation or charges triggered. Seven locales and unit tests included; authenticated browser and paid-provider verification remain pending. Local history links and Credits drafts are separate paths and were not changed here.

## V1.8 public live bookmarks

Live detail reuses the saved-wallpaper control and all seven existing locale messages. Bookmarks share the 100-item local limit but use a separate live-gallery key; My Creations displays the current approved poster and MP4 detail link, never the stored URL or an image download for a video. Both video download/display and poster display rights are rechecked on lookup; withdrawn entries are removable without exposing media. The Studio image-download list excludes video bookmarks. No account/cloud sync, new media, AI calls or paid operations. Regression coverage for key separation, toggle and withdrawal; browser acceptance remains separate.

## Browser regression follow-up

For fba464a, push CI passed; PR CI failed waiting for the original static download event (SEO audit reported zero findings; seven localized route checks passed). Root cause not independently reproduced; a pre-hydration click is a plausible race. Disable the download and bookmark controls until their client mount effects run. Preserve the real download byte count and digest checks and add bounded failure diagnostics and real live bookmark toggle assertions. No test bypass, no production changes. Await both CI runs for the fix.

## 2026-12-15 · free downloads and local promotion

My Creations now includes a local download history for public static and live gallery items. A maximum of 50 attempts are stored as ID, media kind, time and status. No media URL, prompt, file bytes or private creation data is saved. A browser handoff is displayed as started, with separate opened and failed states. The browser does not confirm a filesystem save. Normal enhanced clicks are recorded. Native no-script and modifier-key navigation may bypass history. Retry resolves the current catalog and rights again, including the video poster. A removed item can be deleted but cannot be retried. Data stays within the browser origin and storage changes propagate across tabs.

### Topic exports

Run from apps/web. The sample reads three existing images and validates six tasks with no export.

```sh
npm run wallpapers:campaign -- docs/seo-audit/promotion-plans/phone-night.json
```

Give each local plan its own ID and topic. Supply a week and 1–30 entries with a slug, locale and channel (pinterest, bluesky or both). The usual single-export checks still apply. Only after a person verifies the rights to promote every item, append `--reviewed-for-promotion` to generate local drafts. Each task stores platform, locale, source and copy fingerprints, URL and rendered asset version. Same-locale and same-channel artwork or normalized copy duplicates block the batch even across weeks. This includes earlier single bundles and completed local campaign manifests still in the outbox. It is not a check against a platform or another machine. Run one export at a time.

Use `npm run wallpapers:campaign -- mark phone-night-01 001 held` for an existing exported task. The command appends a dated operator record. Allowed values are draft, held, ready, published and cancelled. Read status files in sequence for the latest note. No posting or scheduling API is used. A manual status is not independent proof of publication. Only fixtures were exported during QA. Video promotion and completed payment attribution remain open.

### V1.7 loop evidence

Run `npm run wallpapers:loops` with Node 24, ffmpeg and ffprobe. The active list now drives video audit selection. The existing poster process extracts a frame in gen-live-demos.mjs. The check verifies the permitted source and poster bytes against the registry, dimensions and decode. Six H.264 files at 1280 × 704 each decoded 104 frames in 4.337667 seconds of media time. The comparison uses mean absolute luma differences at 96 × 54. A loop is flagged when its last-to-first change exceeds both 2 and three times the in-clip 95th percentile. This is a signal for visual review, not a judgment on artistic quality.

| Clip | Typical upper bound (p95) | Last to first | Review |
| --- | ---: | ---: | --- |
| haunted-manor | 0.41 | 4.27 | yes |
| sakura-night-anime | 0.48 | 3.36 | yes |
| seoul-neon-rain | 0.84 | 4.68 | yes |
| mecha-awakening | 0.70 | 4.36 | yes |
| interstellar-frontier | 0.43 | 4.00 | yes |
| dragon-realm | 0.67 | 12.24 | yes |

No video was rewritten. No additional portrait rights or original publication dates were inferred. Native-device and paid provider checks are outstanding.

### Local acceptance

- Web TypeScript and vinext Cloudflare build passed. ESLint passed with 29 warnings. Vitest ran 63 suites with 411 passes and one private-file skip. Node media tests passed 12, URL identity tests passed three. The registry check covered 212 records. Local private-media binaries were absent.
- The local release browser checked seven locales, original SHA256, studio navigation and fallback pricing, MP4 playback and download, live bookmarks, metadata and retries of both formats with byte comparisons. The production site and physical mobile devices were outside this test.
- A local crawl of 924 sitemap locations and 7,392 alternates found zero P1/P2/P3 issues, broken links or orphans. No indexing, traffic or search bot claims.
- V2.0 regression uncovered an outdated migration count. The API test now checks the applied versions against the ordered SQL files and queries wallet and reservation columns. API typecheck passed. Full API run passed 373 cases with one opt-in timeout skipped. The skipped case passed separately using the local 120-second timeout fixture. No live payment, refund, grant or generation calls.

## 2026-12-15 · MP4 drafts and checkout follow-up

### Live campaign support

The campaign and single-export tools now accept `kind: "video"` in plans or `--kind video` on the single-export CLI. The existing default remains image. Run `npm run wallpapers:campaign -- docs/seo-audit/promotion-plans/live-night.json` to inspect four draft tasks. This command is read-only. Inspect actual destination availability before considering a post. During the December 15 production check, the live index returned HTTP 404 while the branch preview worked. The production sitemap contained 784 entries.

- Only an active, verified, downloadable MP4 with supported original provenance and an approved display poster can be considered. Both hashes are checked, ambiguous records and retired IDs are rejected. Off-site rights still require separate review.
- With human authorization, reuse the exact MP4 and localized text for each requested platform. There is no transcoding or copying of display-only posters. URLs use the live detail route and weekly live attribution. Preview each format on the target platform before use. No account interaction or automatic publication.
- Read-only checks validated the six active MP4s across seven locales and both channels. Actual write tests used synthetic local fixtures only. Draft tasks are neither scheduled nor proof of a referral.

### Checkout return and business reporting

The credits page treats an order query parameter as a lookup hint. Order status comes from the signed-in account list or a matching server sync. A missing result, timeout or mismatched response produces an unverified notice. Paid, pending, failed, canceled, disputed and refunded outcomes have separate handling. If a webhook completed first, refresh the wallet without a duplicate sync-applied analytics event. Cancellations can only be shown when reported by the server. No new hosted payment behavior or charge logic. Purchase counts use the matched ledger events in the restricted report. See docs/deployment/BUSINESS-REPORTING.md.

### Follow-up evidence

Both GitHub runs for be3efead8ccbd89b8565484420a5453cd35ecad2 passed (push 49537958338, PR 49537965607). Additional local Chromium checks at 390, 820 and 1440 CSS pixels verified ten space collection entries, no horizontal overflow on that collection, the live index and My Creations, H.264 playback across a loop boundary, pause and MP4 download history. This covers simulated viewports only.

For the follow-up code, local TypeScript and build passed, lint had zero errors and 29 warnings. All 375 isolated API tests passed with the opt-in 120-second fixture enabled. Web tests had 421 passes and one missing private-media skip. All 14 media tests and three URL tests passed. The release browser and local crawl passed again at 924 URLs and 7,392 alternates. No live payment, provider request, deployment or customer database access.

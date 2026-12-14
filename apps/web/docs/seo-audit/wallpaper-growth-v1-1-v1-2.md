# Growth V1.1/V1.2 — release candidate

Base: baa4a2de. No production deploy, API/Worker, payment logic, media-rights decisions or AI generation changes.

## V1.1
- Native phone/desktop collections reuse the >=8 downloadable-public-original gate, seven-language metadata and sitemap.
- Size guide: common example canvases and explicit local browser screen estimate, not a verified model-specific hardware reading. Validated w/h query passes to the existing resizer. Detail shortcuts open the crop preview, never auto-download. Original files stay unchanged.
- Existing resizer and detail preview are enhanced; no duplicate thin tool pages. PNG/JPG exports are local and bounded.
- Source events preserve ChatGPT attribution within the document. Signup event only on successful password signup; checkout_started only when a provider session is returned; checkout_sync_applied only when reconciliation actually applies a paid order. This last event is not a complete payment-success or revenue measure: webhook-first orders may already be applied, and attribution ends on document reload. Authoritative paid-order totals, OAuth signup and revenue attribution still need a consent-aware server/analytics integration. Never send raw search, email, prompt, order identifiers or screen estimate. No new analytics provider.
- GEO: robots remains permissive. Verify actual Cloudflare logs/WAF/AI bot settings and OAI-SearchBot source ranges (https://openai.com/searchbot.json). No permission to change security settings; crawl success/recommendation not claimed.

## V1.2
- Local solid/gradient PNG generator with color selection, angle, custom size, preview and export. Seven-language content and links.
- Existing device preview gains a switchable phone clock overlay; export contains only artwork, no clock.
- Editorial color/scene/mood tags for 21 selected works based on existing descriptions, not an image-color measurement. Tags combine with existing filters, not indexable combinations. Unknown tags remain unknown. Expand after artwork review.
- Documented release sorting uses public-promotion commits 070f5aa, d645a10, b3beb26 and 9bcdec4 (Nov 14–15). No guessed creation dates or fake popularity; unknown dates are last. Featured sort uses existing curated featured set.
- Each new tool has practical localized guidance and related links. Dedicated OS installation tutorials and device-model database require verified source and real testing; not in this release candidate.

## Required verification before merge
Run typecheck, lint, full Vitest, rights:check, build:vinext and SEO audit in a full checkout. Confirm seven-language initial HTML title/description/canonical/hreflang and sitemap; collections meet threshold, no unpublished assets, existing private noindex retained. Use local browser fixtures to compare preview and PNG, test all sizes including ultrawide, lock-screen clock excluded from export, upload and direct size handoff. Confirm existing header/footer (community hidden), free original downloads and Create similar. Verify registration and checkout events with mocks (no live purchase) and configured consented analytics; no synthetic live AI generation. Validate crawler access from production logs. Current connector environment cannot run those checks. No changes to production deployment.

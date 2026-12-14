# V1.6 — local wallpaper batch intake

Run from apps/web after npm ci. Uses the existing sharp dependency already pinned in the lockfile (no new service, no AI calls).

```powershell
cd D:\Project\wallhaze\apps\web
npm run wallpapers:import -- --inbox "D:\Wallpapers\car-batch" --batch car-001
npm run wallpapers:import -- --inbox "D:\Wallpapers\car-batch" --batch car-001 --stage
```

Default is dry-run, writes nothing. --stage creates only apps/web/wallpaper-imports/car-001 (git-ignored) with originals/, previews/, and review.json. Each original is byte-for-byte preserved. Accepted inputs are nonanimated JPG/PNG/WebP, 128px minimum per dimension, 24 MiB maximum, 40 MP maximum, 100 inbox entries per batch. Checks file signatures via actual decoder/extension matching, dimensions, SHA256 duplicates within batch and all existing registry records, rejects orientation requiring correction and symlinks. Preview is <=640px in each dimension and never enlarged. Private drafts have blank seven-language copy fields (no fabricated descriptions or search volumes), classification, source/license/provenance and explicit approval fields. Metadata presence is a review flag; human inspection of privacy, visible content, rights, attribution and actual permitted uses is required. No copyright guarantee. No near-duplicate detection yet. Separate intake batches are not a global duplicate index; recheck hashes at publication. Existing batches are never overwritten.

This stage does not alter gallery seeds, rights registry, translations, public files or Sitemap. Editing review.json alone does not publish. Do not move originals directly to public/. The later publishing stage must verify approval/evidence, current hash, slug, style IDs, all seven locales, provenance, actual public file path and duplicates; regenerate derivatives and run full rights and build checks before a reviewed PR. The existing rights checker now includes PNG/JPEG and additional image extensions in its unregistered-file scan (prior scan only JPG/WebP). No real asset batch imported in CI; fixtures are generated locally. No production release.

## Read-only release preflight

After a human has reviewed actual source rights, visible content and metadata, fill the seven locale fields, existing styleId, tags and review fields in the private review.json. Set each reviewed row reviewStatus to `approved` (not `verified`); keep both public access flags false. Explicitly approve display/download and metadata review. Record real reviewer, date, source type, author, evidence, boolean AI status, and CC0/CC0-1.0 or self-authored licence. CC0 also requires an HTTPS source page. This conservative policy does not automatically approve AI-generated art or determine legal rights.

Run `npm run wallpapers:preflight -- --batch car-001` from apps/web. Exit 0 means all rows passed these preflight checks, 2 means blocked rows, 1 means invalid manifest or execution error. No public, registry, translation or draft changes. Rechecks original bytes, paths, style IDs, public filenames, registered hashes and seven-language completeness. It is not a publishing command: gallery-ID and translation integration, derivative generation, rights/build checks, final human review and an approved PR remain necessary. No near-duplicate or substantive copy-quality analysis. No AI calls.

## Similarity and private release candidate

`npm run wallpapers:similarity -- --batch car-001` scans current verified public registered gallery originals and the current batch. Uses 64-bit dHash (Hamming <=6), RGB distance <=32 and log aspect ratio difference <=0.08. Flags candidates, not confirmed duplicates; flat or similarly composed images may match, and crops or edits may be missed. No cross-batch private index. Missing, oversized, undecodable or hash-drifted gallery originals are reported as incomplete. No writes. Exit 2 for candidates or incomplete scan.

`npm run wallpapers:prepare -- --batch car-001` requires passing preflight and a complete scan with no candidates. Similar matches are not automatically deleted or overridden; review and remove duplicates or handle genuinely distinct images via a manually reviewed release. Generates only `wallpaper-imports/<batch>/release-candidate/` with byte-identical originals, WebP variants at 640/960/1280/1920 up to native width, and a manifest with hashes, dimensions, approved copy and the reviewed manifest hash. Never overwrites an existing bundle; remove manually after review if a new bundle is needed. The bundle is private and not a publication command. No writes to gallery seed, public media, registry, i18n or sitemap. Use a single local operator, no concurrent edits to staged files or registry during preflight/prepare. Final public integration and fresh rights/build checks remain separate. No actual customer assets processed in CI, no AI API calls.

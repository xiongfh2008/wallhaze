# Gallery loading and Clarity playback · 2026-12-16

Local verification only. Reference master d1f3980c06289655286d157cb3cdacbe1666e9e0 and source tree 935ef265982ac6c32a78c1392686c804c57337aa.

## Two distinct failure modes

- Replaying a saved home document without its CSS produced an oversized logo (550px versus 124px on a 1440px screen), default links and an unscaled nebula. This resembles the reported Clarity frame. It does not establish what the original visitor saw. See [Microsoft recording troubleshooting](https://learn.microsoft.com/en-us/clarity/session-recordings/troubleshooting-recordings).
- In the gallery, a decoded card image previously stayed transparent until hydration. Native image rendering now determines visibility. Fixed layout ratios, public display gates, original downloads and detail artwork are preserved. A failed derivative gets a single original-source retry with JS, then the gradient.
- Preview cards use available WebP derivatives and grid-specific size hints. Normal links remain crawlable, with speculative detail loading disabled in dense grids and the gallery index.

## Release stylesheet procedure

The Vite client build copies three explicitly listed snapshots to the historical static asset paths without adding links to current HTML. No runtime remote fetch or middleware change is needed.

| Referenced asset | Provenance |
| --- | --- |
| CXkoS2rd.css | Dec 13 home HTML. Rebuilt using 1df85fcd945b6e536bc4af0b89382ed8d007e7dc, same generated filename |
| BKGICF1M.css | Dec 15 detail HTML. Rebuilt using baa4a2de3e1d4963cedf04569e81f7ef4dbc6174, same generated filename |
| COOSc1MY.css | Dec 16. Local build bytes matched the live CSS by SHA256 |

The two older production bodies could not be independently rehashed because their URLs returned 404. The original recording's exact CSS URL was unavailable. Cached playback data might not change.

Before replacing a release, copy its verified, previously public stylesheet from the outgoing build into scripts/release-css, keep the original basename and register the SHA256 in scripts/retained-styles.mjs. Review the list during releases. This is a bounded manual snapshot list. Never alias an older hash to new CSS. Verify old URLs return CSS and the current HTML links only its own stylesheet. Test with npm run build:vinext and the local Vite preview. The snapshots are for this delivery target only.

## Local evidence

Chromium on the zh gallery, scripts held on phone, tablet and desktop. The first four images decoded and displayed before scripts were released. The selected files totaled 324464 bytes versus 804110 before. The mobile Sakura Nights detail page selected 874462 bytes for eight related images versus 18697981 before. These are file sizes. Actual transfer times and field Web Vitals remain unmeasured.

Check URL-level performance and real static-resource response codes by device and time window after a separately authorized release. The screenshot alone does not establish a loading time. No WAF, production or tracking changes are included.

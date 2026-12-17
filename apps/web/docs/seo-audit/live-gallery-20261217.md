# Live wallpaper gallery and detail pages · 2026-12-17

Local check against WallHaze master b05f34263eb00c2beb268b41525328b8cd8221e1. Site routes, canonicals, locales, video metadata, media permissions and credit rules remain unchanged.

## Behavior

- Six approved landscape originals use a responsive one, two or three column grid. Categories follow the existing fantasy, anime and future fragment names. All detail links and video posters are present in the HTML. The banner reuses a poster from the current approved list. If an item is withdrawn it drops out of the feature, gallery and related links.
- Player defaults remain muted, inline, looping and preload none. A visible pause control, buffering feedback and retry apply to the public player. Filtering a video out of view pauses it. Browsers with scripts disabled get native controls, fragment links and direct downloads.
- Local gallery bookmarks share the existing store. Downloads recheck the public catalog in the enhanced handler and report browser handoff. Sizes are decimal MB from the rights registry. Creation remains a separate credits action. Setup links lead to the Windows, macOS, Android and iPhone sections of the existing guide.
- The outgoing D_9MiR9I.css matched the public response and base build by SHA256. Four retained stylesheets were fetched from the local Workers preview and compared byte for byte with their snapshots. New HTML links only the current stylesheet.

## Acceptance

Node 24.24.0 with existing locked dependencies and local font cache. Built the vinext Cloudflare target with the API set to an invalid test origin. Chromium tests block external requests. Timing and placement below describe a local rendering, with no claim about production load time, indexing or conversion.

| Chinese route and viewport | Baseline | This change |
| --- | ---: | ---: |
| Fully visible previews at 1440 × 900 | 2 | 6 |
| First gallery download top at 390 × 844 | 706 px | 547 px |
| Sakura Night detail download top at 1440 × 900 | 849 px | 265 px |
| Sakura Night detail download top at 390 × 844 | 512 px | 437 px |

- English, simplified Chinese, Japanese, Korean, Spanish, French and German gallery and Sakura Night detail pages at widths 320, 390, 768, 1024, 1440. In 70 checks no page overflowed horizontally. The first download control was entirely visible on each tested screen. No MP4 requests occurred before playback or download.
- Tapped play and pause on each of six videos in Chromium. All six downloaded MP4s matched the originals by SHA256. Every file decoded at 1280 × 704 with duration about 4.34 seconds. Also verified forced network error and retry, exclusive playback, category and back navigation, hiding a playing video, bookmark persistence, no-script download and the standard browser release suite. The existing sitemap contains 42 localized video entries.
- TypeScript and the Cloudflare build passed. ESLint reported 26 existing warnings, no errors. Web Vitest passed 439 tests, one private archive check skipped. The public media audit covered 234 records. The private archive was unavailable. API typecheck passed. Three API setup hooks timed out during concurrent testing, and all 38 isolated tests passed serially with the same assertion and timeout settings.
- Pending separate verification on real iOS and Android hardware and in production. No external AI generation, payment, new media approval, publication date or claims of seamless loop quality are involved.

## Local crawl

The audit checked 1,078 sitemap URLs, 8,624 language alternatives and 8,043 additional link targets. It found zero broken links, orphans or P1, P2 or P3 issues. Each of the 42 localized detail responses matched its canonical, eight language alternatives, H1, VideoObject name, video source, poster, three related links and Studio style handoff. Tapping the four setup links in a mobile viewport positioned each target heading below the header. First publication dates remain unverified, so no uploadDate was inferred.

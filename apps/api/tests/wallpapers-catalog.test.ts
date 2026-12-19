import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildTestApp } from "./helpers.js";
import type { CatalogData } from "../src/modules/wallpapers/wallpapers.routes.js";

/**
 * WCAT suite — GET /v1/wallpapers/catalog(+/version). The catalog module is
 * database-free; every test points WALLPAPER_CATALOG_PATH at a fixture file
 * written to a temp dir. No network is touched (setup.ts deny-all holds).
 */

const FIXTURE: CatalogData = {
  version: "f1x2e3a4b5c6d7e8",
  updatedAt: "2026-07-01T00:00:00.000Z",
  wallpapers: [
    {
      id: "alpha-dawn",
      title: "Alpha Dawn",
      kind: "image",
      downloadUrl: "https://wallhaze.com/images/wallpapers/alpha-dawn.jpg",
      thumbnailUrl: "https://wallhaze.com/images/wallpapers/alpha-dawn-640.webp",
      width: 768,
      height: 1376,
      sizeBytes: 12345,
      sha256: "a".repeat(64),
      fileType: "jpg",
      publishedAt: "2026-03-05T10:00:00.000Z",
      category: "anime",
      tags: ["anime", "phone"],
      popularity: 0,
    },
    {
      id: "bravo-city",
      title: "Bravo City Nights",
      kind: "image",
      downloadUrl: "https://wallhaze.com/images/wallpapers/bravo-city.png",
      thumbnailUrl: "https://wallhaze.com/images/wallpapers/bravo-city-640.webp",
      width: 768,
      height: 1376,
      sizeBytes: 23456,
      sha256: "b".repeat(64),
      fileType: "png",
      publishedAt: "2026-05-10T10:00:00.000Z",
      category: "cyberpunk",
      tags: ["cyberpunk", "desktop"],
      popularity: 1,
    },
    {
      id: "charlie-peak",
      title: "Charlie Peak",
      kind: "image",
      downloadUrl: "https://wallhaze.com/images/wallpapers/charlie-peak.jpg",
      thumbnailUrl: "https://wallhaze.com/images/wallpapers/charlie-peak.jpg",
      width: 768,
      height: 1376,
      sizeBytes: 34567,
      fileType: "jpg",
      publishedAt: "2026-01-20T10:00:00.000Z",
      category: "nature",
      tags: ["nature", "desktop"],
      popularity: 2,
    },
    {
      id: "delta-bloom",
      title: "Delta Bloom",
      kind: "image",
      downloadUrl: "https://wallhaze.com/images/wallpapers/delta-bloom.jpg",
      thumbnailUrl: "https://wallhaze.com/images/wallpapers/delta-bloom-640.webp",
      width: 768,
      height: 1376,
      sizeBytes: 45678,
      sha256: "d".repeat(64),
      fileType: "jpg",
      publishedAt: "2026-07-01T10:00:00.000Z",
      category: "anime",
      tags: ["anime", "desktop"],
      popularity: 3,
    },
    {
      id: "echo-live",
      title: "Echo Live Demo",
      kind: "video",
      downloadUrl: "https://wallhaze.com/videos/live-demos/echo-live.mp4",
      thumbnailUrl: "https://wallhaze.com/videos/live-demos/echo-live.jpg",
      width: 1280,
      height: 704,
      sizeBytes: 2043934,
      sha256: "e".repeat(64),
      fileType: "mp4",
      publishedAt: "2026-06-15T10:00:00.000Z",
      category: "live-demo",
      tags: ["live", "dynamic"],
      popularity: 4,
    },
    {
      id: "foxtrot-live",
      title: "Foxtrot Waves",
      kind: "video",
      downloadUrl: "https://wallhaze.com/videos/live-demos/foxtrot-live.mp4",
      thumbnailUrl: "https://wallhaze.com/videos/live-demos/foxtrot-live.jpg",
      width: 1280,
      height: 720,
      sizeBytes: 2171419,
      fileType: "mp4",
      publishedAt: "2025-12-30T10:00:00.000Z",
      category: "live-demo",
      tags: ["live", "dynamic"],
      popularity: 5,
    },
  ],
};

/** latest-sort order of the fixture (publishedAt desc, ties id asc). */
const LATEST_ORDER = [
  "delta-bloom",
  "echo-live",
  "bravo-city",
  "alpha-dawn",
  "charlie-peak",
  "foxtrot-live",
];

let fixtureDir: string | null = null;

beforeAll(() => {
  fixtureDir = mkdtempSync(join(tmpdir(), "wallpapers-catalog-"));
  writeFileSync(
    join(fixtureDir, "catalog-data.json"),
    JSON.stringify(FIXTURE, null, 2),
    "utf8"
  );
  process.env.WALLPAPER_CATALOG_PATH = join(fixtureDir, "catalog-data.json");
});

afterAll(() => {
  delete process.env.WALLPAPER_CATALOG_PATH;
  if (fixtureDir) {
    rmSync(fixtureDir, { recursive: true, force: true });
    fixtureDir = null;
  }
});

async function catalogApp() {
  return (await buildTestApp({})).app;
}

describe("GET /v1/wallpapers/catalog", () => {
  it("WCAT-01: no page param → full-list mode returns all 6 with version/updatedAt", async () => {
    const app = await catalogApp();
    const res = await app.inject({ method: "GET", url: "/v1/wallpapers/catalog" });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.total).toBe(6);
    expect(body.page).toBe(1);
    expect(body.pageSize).toBe(6);
    expect(body.version).toBe(FIXTURE.version);
    expect(body.updatedAt).toBe(FIXTURE.updatedAt);
    expect(body.wallpapers.map((w: { id: string }) => w.id)).toEqual(LATEST_ORDER);
    expect(res.headers["cache-control"]).toBe("public, max-age=300");
    await app.close();
  });

  it("WCAT-02: page=2&pageSize=2 → the correct slice of the latest-sorted list, total stays 6", async () => {
    const app = await catalogApp();
    const res = await app.inject({
      method: "GET",
      url: "/v1/wallpapers/catalog?page=2&pageSize=2",
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.total).toBe(6);
    expect(body.page).toBe(2);
    expect(body.pageSize).toBe(2);
    expect(body.wallpapers.map((w: { id: string }) => w.id)).toEqual([
      "bravo-city",
      "alpha-dawn",
    ]);
    await app.close();
  });

  it("WCAT-03: kind=video/image filter; an invalid kind is a 400 VALIDATION_ERROR", async () => {
    const app = await catalogApp();
    const videos = await app.inject({
      method: "GET",
      url: "/v1/wallpapers/catalog?kind=video",
    });
    expect(videos.statusCode).toBe(200);
    const videoBody = videos.json();
    expect(videoBody.total).toBe(2);
    expect(videoBody.wallpapers.map((w: { id: string }) => w.id)).toEqual([
      "echo-live",
      "foxtrot-live",
    ]);

    const images = await app.inject({
      method: "GET",
      url: "/v1/wallpapers/catalog?kind=image",
    });
    expect(images.statusCode).toBe(200);
    const imageBody = images.json();
    expect(imageBody.total).toBe(4);
    for (const item of imageBody.wallpapers) {
      expect(item.kind).toBe("image");
    }

    const invalid = await app.inject({
      method: "GET",
      url: "/v1/wallpapers/catalog?kind=bananas",
    });
    expect(invalid.statusCode).toBe(400);
    expect(invalid.json().error.code).toBe("VALIDATION_ERROR");
    await app.close();
  });

  it("WCAT-04: q matches title case-insensitively; no match → empty list with total 0 (200)", async () => {
    const app = await catalogApp();
    const match = await app.inject({
      method: "GET",
      url: "/v1/wallpapers/catalog?q=BRAVO",
    });
    expect(match.statusCode).toBe(200);
    const matchBody = match.json();
    expect(matchBody.total).toBe(1);
    expect(matchBody.wallpapers.map((w: { id: string }) => w.id)).toEqual([
      "bravo-city",
    ]);

    const tagMatch = await app.inject({
      method: "GET",
      url: "/v1/wallpapers/catalog?q=phone",
    });
    expect(tagMatch.statusCode).toBe(200);
    expect(tagMatch.json().wallpapers.map((w: { id: string }) => w.id)).toEqual([
      "alpha-dawn",
    ]);

    const none = await app.inject({
      method: "GET",
      url: "/v1/wallpapers/catalog?q=zzz-no-such-wallpaper",
    });
    expect(none.statusCode).toBe(200);
    const noneBody = none.json();
    expect(noneBody.total).toBe(0);
    expect(noneBody.wallpapers).toEqual([]);
    await app.close();
  });

  it("WCAT-05: sort=popular ranks by popularity; sort=latest ranks by publishedAt desc", async () => {
    const app = await catalogApp();
    const popular = await app.inject({
      method: "GET",
      url: "/v1/wallpapers/catalog?sort=popular",
    });
    expect(popular.statusCode).toBe(200);
    expect(
      popular.json().wallpapers.map((w: { id: string }) => w.id)
    ).toEqual([
      "alpha-dawn",
      "bravo-city",
      "charlie-peak",
      "delta-bloom",
      "echo-live",
      "foxtrot-live",
    ]);

    const latest = await app.inject({
      method: "GET",
      url: "/v1/wallpapers/catalog?sort=latest",
    });
    expect(latest.statusCode).toBe(200);
    expect(
      latest.json().wallpapers.map((w: { id: string }) => w.id)
    ).toEqual(LATEST_ORDER);

    const invalidSort = await app.inject({
      method: "GET",
      url: "/v1/wallpapers/catalog?sort=newest",
    });
    expect(invalidSort.statusCode).toBe(400);
    expect(invalidSort.json().error.code).toBe("VALIDATION_ERROR");
    await app.close();
  });

  it("WCAT-07: invalid pageSize (0, 201, abc) and page 0 → 400 VALIDATION_ERROR", async () => {
    const app = await catalogApp();
    for (const query of [
      "page=1&pageSize=0",
      "page=1&pageSize=201",
      "page=1&pageSize=abc",
      "page=0",
    ]) {
      const res = await app.inject({
        method: "GET",
        url: `/v1/wallpapers/catalog?${query}`,
      });
      expect(res.statusCode).toBe(400);
      expect(res.json().error.code).toBe("VALIDATION_ERROR");
    }
    await app.close();
  });

  it("WCAT-08: category filters by exact match", async () => {
    const app = await catalogApp();
    const anime = await app.inject({
      method: "GET",
      url: "/v1/wallpapers/catalog?category=anime",
    });
    expect(anime.statusCode).toBe(200);
    const animeBody = anime.json();
    expect(animeBody.total).toBe(2);
    expect(animeBody.wallpapers.map((w: { id: string }) => w.id)).toEqual([
      "delta-bloom",
      "alpha-dawn",
    ]);

    const live = await app.inject({
      method: "GET",
      url: "/v1/wallpapers/catalog?category=live-demo",
    });
    expect(live.statusCode).toBe(200);
    expect(live.json().total).toBe(2);

    const empty = await app.inject({
      method: "GET",
      url: "/v1/wallpapers/catalog?category=no-such-style",
    });
    expect(empty.statusCode).toBe(200);
    expect(empty.json().total).toBe(0);
    await app.close();
  });
});

describe("GET /v1/wallpapers/catalog/version", () => {
  it("WCAT-06: returns version/updatedAt/total with an ETag and cache headers", async () => {
    const app = await catalogApp();
    const res = await app.inject({
      method: "GET",
      url: "/v1/wallpapers/catalog/version",
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.version).toBe(FIXTURE.version);
    expect(body.updatedAt).toBe(FIXTURE.updatedAt);
    expect(body.total).toBe(6);
    expect(res.headers["etag"]).toContain(FIXTURE.version);
    expect(res.headers["cache-control"]).toBe("public, max-age=300");
    await app.close();
  });
});

describe("committed catalog data file", () => {
  it("WCAT-09: the real assets/wallpapers/catalog-data.json parses and matches the published counts", async () => {
    // Mirrors the production load path: the committed file must be present
    // and valid, or the deployed API would 500 on every catalog request.
    const realPath = join(
      process.cwd(),
      "assets",
      "wallpapers",
      "catalog-data.json"
    );
    const app = (await buildTestApp({})).app;
    process.env.WALLPAPER_CATALOG_PATH = realPath;
    try {
      const res = await app.inject({
        method: "GET",
        url: "/v1/wallpapers/catalog?kind=video",
      });
      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.total).toBe(14);
      const full = await app.inject({ method: "GET", url: "/v1/wallpapers/catalog" });
      expect(full.statusCode).toBe(200);
      const fullBody = full.json();
      expect(fullBody.total).toBe(130);
      expect(
        fullBody.wallpapers.filter((w: { kind: string }) => w.kind === "image").length
      ).toBe(116);
      expect(fullBody.version).toMatch(/^[0-9a-f]{16}$/);
    } finally {
      process.env.WALLPAPER_CATALOG_PATH = join(fixtureDir!, "catalog-data.json");
      await app.close();
    }
  });
});

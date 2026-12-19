/**
 * Runs against a real PostgreSQL database. Skipped unless TEST_DATABASE_URL is set,
 * e.g. TEST_DATABASE_URL=postgres://news:news@localhost:5432/news_test npm test
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { createDatabase, type Database } from "./db/client.js";
import { runMigrations } from "./db/migrate.js";
import { seedSources } from "./db/seed.js";
import { feeds, sources } from "./db/schema.js";
import { decodeCursor, listArticles } from "./api/articles-query.js";
import { processFeed, type IngestorRegistry } from "./ingestion/feed-processor.js";
import { deleteExpiredArticles } from "./scheduler/jobs.js";
import type { RawArticle } from "./ingestion/types.js";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const noImages = async () => ({ imageUrl: null, publishedAt: null, title: null });

describe.skipIf(!testDatabaseUrl)("ingestion pipeline (PostgreSQL)", () => {
  let db: Database;
  let close: () => Promise<void>;
  const now = new Date("2026-11-28T12:00:00Z");

  const fakeIngestors = (items: RawArticle[]): IngestorRegistry => ({
    rss: { fetch: async () => items },
    scraping: { fetch: async () => items },
  });

  beforeAll(async () => {
    ({ db, close } = createDatabase(testDatabaseUrl));
    await db.execute(sql`drop schema if exists public cascade; drop schema if exists drizzle cascade; create schema public;`);
    await runMigrations(db);
    await seedSources(db, [
      {
        slug: "regional-agency",
        name: "Regional agency",
        baseUrl: "https://agency.example.it/",
        sourceType: "agency",
        publisherGroup: "Agency group",
        fetchIntervalMinutes: 15,
        feeds: [
          { url: "https://agency.example.it/rss", language: "it", ingestionMethod: "rss", includeKeywords: ["bolzano"], isActive: true },
        ],
      },
    ]);
  });

  afterAll(async () => {
    await close?.();
  });

  const loadFeed = async () => {
    const [row] = await db
      .select()
      .from(feeds)
      .innerJoin(sources, sql`${feeds.sourceId} = ${sources.id}`)
      .where(sql`${sources.slug} = 'regional-agency'`);
    return row!.feeds;
  };

  it("filters, stores and deduplicates articles", async () => {
    const items: RawArticle[] = [
      { title: "Neve a Bolzano", url: "https://agency.example.it/1", summary: null, imageUrl: null, publishedAt: new Date("2026-11-28T10:00:00Z") },
      { title: "Traffico a Trento", url: "https://agency.example.it/2", summary: null, imageUrl: null, publishedAt: new Date("2026-11-28T09:00:00Z") },
      { title: "Bolzano, data futura", url: "https://agency.example.it/3", summary: null, imageUrl: null, publishedAt: new Date("2030-01-01T00:00:00Z") },
    ];

    const first = await processFeed(db, await loadFeed(), fakeIngestors(items), now, noImages);
    expect(first).toMatchObject({ fetched: 3, kept: 2, inserted: 2 });

    const second = await processFeed(db, await loadFeed(), fakeIngestors(items), now, noImages);
    expect(second.inserted).toBe(0);

    const page = await listArticles(db, { languages: ["it"], sourceSlugs: [], limit: 1 });
    expect(page.items[0]?.title).toBe("Bolzano, data futura");
    expect(page.items[0]?.publishedAt).toEqual(now);
    expect(page.items[0]?.source.slug).toBe("regional-agency");

    const nextPage = await listArticles(db, { languages: [], sourceSlugs: [], limit: 10, cursor: decodeCursor(page.nextCursor!)! });
    expect(nextPage.items.map((item) => item.title)).toEqual(["Neve a Bolzano"]);
    expect(nextPage.nextCursor).toBeNull();
  });

  it("dates an undated first-import backlog hours back, then later items at first sight", async () => {
    await seedSources(db, [
      {
        slug: "undated-tv",
        name: "Undated TV",
        baseUrl: "https://tv.example.it/",
        sourceType: "tv",
        fetchIntervalMinutes: 30,
        feeds: [{ url: "https://tv.example.it/", language: "it", ingestionMethod: "scraping", isActive: true }],
      },
    ]);
    const [row] = await db
      .select()
      .from(feeds)
      .innerJoin(sources, sql`${feeds.sourceId} = ${sources.id}`)
      .where(sql`${sources.slug} = 'undated-tv'`);
    const feed = row!.feeds;
    const undated = (url: string, title: string): RawArticle => ({ title, url, summary: null, imageUrl: null, publishedAt: null });

    await processFeed(db, feed, fakeIngestors([undated("https://tv.example.it/1", "Primo"), undated("https://tv.example.it/2", "Secondo")]), now, noImages);
    await processFeed(db, feed, fakeIngestors([undated("https://tv.example.it/3", "Terzo")]), now, noImages);

    const page = await listArticles(db, { languages: [], sourceSlugs: ["undated-tv"], limit: 10 });
    expect(page.items.map((item) => [item.title, item.publishedAt.toISOString(), item.publishedAtEstimated])).toEqual([
      ["Terzo", now.toISOString(), true],
      ["Primo", new Date(now.getTime() - 6 * 3600_000).toISOString(), true],
      ["Secondo", new Date(now.getTime() - 6 * 3600_000 - 60_000).toISOString(), true],
    ]);
  });

  it("records failures with a growing counter", async () => {
    const broken: IngestorRegistry = {
      rss: { fetch: async () => { throw new Error("HTTP 404"); } },
      scraping: { fetch: async () => [] },
    };
    await processFeed(db, await loadFeed(), broken, now, noImages);
    await processFeed(db, await loadFeed(), broken, now, noImages);

    const feed = await loadFeed();
    expect(feed.lastFetchStatus).toBe("error");
    expect(feed.lastFetchError).toBe("HTTP 404");
    expect(feed.consecutiveFailures).toBe(2);
  });

  it("removes articles older than the retention window", async () => {
    const deleted = await deleteExpiredArticles(db, 7, new Date("2026-12-10T00:00:00Z"));
    // 2 from the regional agency + 3 from the undated TV test
    expect(deleted).toBe(5);
  });
});

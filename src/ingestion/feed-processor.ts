import { and, eq, inArray, sql } from "drizzle-orm";
import type { Database } from "../db/client.js";
import { articles, feeds, type Feed, type NewArticle } from "../db/schema.js";
import { computeContentHash } from "./deduplication.js";
import { resolveLanguage } from "./language.js";
import { completeTitle, createPageDetailsFinder, isTruncatedTitle, type PageDetailsFinder } from "./page-image.js";
import { createKeywordMatcher } from "./region-filter.js";
import { RssIngestor } from "./rss-ingestor.js";
import { ScrapingIngestor } from "./scraping-ingestor.js";
import { KontentIngestor } from "./kontent-ingestor.js";
import type { Ingestor, RawArticle } from "./types.js";
import { classifyTopic } from "./topic.js";
import { findPlaces } from "../places/match.js";

export type IngestorRegistry = Record<Feed["ingestionMethod"], Ingestor>;

export function createDefaultIngestors(): IngestorRegistry {
  return { rss: new RssIngestor(), scraping: new ScrapingIngestor(), kontent: new KontentIngestor() };
}

/** Article pages fetched per feed run to find a missing photo or date; keeps a first run on a big feed polite. */
const MAX_IMAGE_LOOKUPS = 60;
const IMAGE_LOOKUP_CONCURRENCY = 4;
/**
 * Undated items found on a feed's first import are a backlog of unknown age (Alto Adige TV publishes
 * no dates at all). They are placed this far back, in listing order, so they sit below today's dated
 * news instead of all claiming to be minutes old.
 */
const UNDATED_BACKLOG_AGE_MS = 6 * 60 * 60_000;

export interface FeedRunResult {
  feedId: number;
  fetched: number;
  kept: number;
  inserted: number;
  error?: string;
}

export async function processFeed(
  db: Database,
  feed: Feed,
  ingestors: IngestorRegistry,
  now: Date = new Date(),
  findDetails: PageDetailsFinder = createPageDetailsFinder(),
): Promise<FeedRunResult> {
  try {
    const rawArticles = await ingestors[feed.ingestionMethod].fetch({
      url: feed.url,
      scraperConfig: feed.scraperConfig,
    });

    const matchesRegion = createKeywordMatcher(feed.includeKeywords ?? []);
    const keptArticles = rawArticles.filter((raw) => matchesRegion(`${raw.title} ${raw.summary ?? ""}`));
    const newArticles = await dropKnownArticles(db, feed.sourceId, keptArticles);
    await fillMissingDetails(newArticles, findDetails);
    const isFirstImport = !(await feedHasArticles(db, feed.id));
    const rows = newArticles.map((raw, index) => toNewArticle(raw, feed, now, isFirstImport ? index : null));
    const inserted = await insertArticles(db, rows);

    await recordSuccess(db, feed.id, now);
    return { feedId: feed.id, fetched: rawArticles.length, kept: keptArticles.length, inserted };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await recordFailure(db, feed.id, now, message);
    return { feedId: feed.id, fetched: 0, kept: 0, inserted: 0, error: message };
  }
}

async function dropKnownArticles(db: Database, sourceId: number, rawArticles: RawArticle[]): Promise<RawArticle[]> {
  if (rawArticles.length === 0) return rawArticles;

  const known = await db
    .select({ url: articles.url })
    .from(articles)
    .where(and(eq(articles.sourceId, sourceId), inArray(articles.url, rawArticles.map((raw) => raw.url))));
  const knownUrls = new Set(known.map((row) => row.url));
  return rawArticles.filter((raw) => !knownUrls.has(raw.url));
}

/**
 * Feeds without pictures (SALTO, ANSA...) still get one: the og:image of the article page.
 * Scraped listings carry no date, so the same page visit reads the publication time too;
 * without it a first scrape would date a whole home page "now".
 */
async function fillMissingDetails(rawArticles: RawArticle[], findDetails: PageDetailsFinder): Promise<void> {
  const queue = rawArticles
    .filter((raw) => !raw.imageUrl || !raw.publishedAt || isTruncatedTitle(raw.title))
    .slice(0, MAX_IMAGE_LOOKUPS);

  const worker = async () => {
    for (let raw = queue.shift(); raw; raw = queue.shift()) {
      const details = await findDetails(raw.url);
      raw.imageUrl ??= details.imageUrl;
      raw.publishedAt ??= details.publishedAt;
      raw.title = completeTitle(raw.title, details.title);
    }
  };
  await Promise.all(Array.from({ length: IMAGE_LOOKUP_CONCURRENCY }, worker));
}

async function feedHasArticles(db: Database, feedId: number): Promise<boolean> {
  const [row] = await db.select({ id: articles.id }).from(articles).where(eq(articles.feedId, feedId)).limit(1);
  return Boolean(row);
}

/** `backlogIndex` is the item's position in the listing on a first import, null afterwards. */
function toNewArticle(raw: RawArticle, feed: Feed, now: Date, backlogIndex: number | null): NewArticle {
  const isEstimated = !raw.publishedAt;
  let publishedAt: Date;
  if (raw.publishedAt) publishedAt = raw.publishedAt <= now ? raw.publishedAt : now;
  else if (backlogIndex !== null) publishedAt = new Date(now.getTime() - UNDATED_BACKLOG_AGE_MS - backlogIndex * 60_000);
  else publishedAt = now;

  return {
    sourceId: feed.sourceId,
    feedId: feed.id,
    title: raw.title,
    summary: raw.summary,
    url: raw.url,
    imageUrl: raw.imageUrl,
    language: resolveLanguage(feed.language, `${raw.title} ${raw.summary ?? ""}`),
    category: feed.category ?? classifyTopic(raw),
    places: findPlaces({ title: raw.title, summary: raw.summary, url: raw.url }),
    contentType: feed.contentType,
    contentHash: computeContentHash(raw.title),
    publishedAt,
    publishedAtEstimated: isEstimated,
  };
}

async function insertArticles(db: Database, rows: NewArticle[]): Promise<number> {
  if (rows.length === 0) return 0;

  const inserted = await db
    .insert(articles)
    .values(rows)
    .onConflictDoNothing({ target: [articles.sourceId, articles.url] })
    .returning({ id: articles.id });
  return inserted.length;
}

async function recordSuccess(db: Database, feedId: number, now: Date): Promise<void> {
  await db
    .update(feeds)
    .set({ lastFetchedAt: now, lastFetchStatus: "success", lastFetchError: null, consecutiveFailures: 0 })
    .where(eq(feeds.id, feedId));
}

async function recordFailure(db: Database, feedId: number, now: Date, message: string): Promise<void> {
  await db
    .update(feeds)
    .set({
      lastFetchedAt: now,
      lastFetchStatus: "error",
      lastFetchError: message.slice(0, 1000),
      consecutiveFailures: sql`${feeds.consecutiveFailures} + 1`,
    })
    .where(eq(feeds.id, feedId));
}

import { and, eq, isNull, lt } from "drizzle-orm";
import cron from "node-cron";
import { config } from "../config.js";
import type { Database } from "../db/client.js";
import { articles, feeds, sources } from "../db/schema.js";
import { createDefaultIngestors, processFeed, type FeedRunResult, type IngestorRegistry } from "../ingestion/feed-processor.js";
import { findSourceLogo } from "../ingestion/source-logo.js";
import { findPlaces } from "../places/match.js";
import { isFeedDue, type ScheduledFeed } from "./due-feeds.js";

const FEED_CONCURRENCY = 4;

export async function loadActiveFeeds(db: Database): Promise<ScheduledFeed[]> {
  const rows = await db
    .select({ feed: feeds, fetchIntervalMinutes: sources.fetchIntervalMinutes })
    .from(feeds)
    .innerJoin(sources, eq(feeds.sourceId, sources.id))
    .where(and(eq(feeds.isActive, true), eq(sources.isActive, true)));
  return rows;
}

export async function fetchFeeds(
  db: Database,
  scheduledFeeds: ScheduledFeed[],
  ingestors: IngestorRegistry = createDefaultIngestors(),
): Promise<FeedRunResult[]> {
  const queue = [...scheduledFeeds];
  const results: FeedRunResult[] = [];

  const worker = async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      results.push(await processFeed(db, next.feed, ingestors));
    }
  };
  await Promise.all(Array.from({ length: FEED_CONCURRENCY }, worker));
  return results;
}

export async function fetchDueFeeds(db: Database, now = new Date()): Promise<FeedRunResult[]> {
  const dueFeeds = (await loadActiveFeeds(db)).filter((scheduled) => isFeedDue(scheduled, now));
  return fetchFeeds(db, dueFeeds);
}

export async function deleteExpiredArticles(db: Database, retentionDays: number, now = new Date()): Promise<number> {
  const cutoff = new Date(now.getTime() - retentionDays * 24 * 60 * 60_000);
  const deleted = await db.delete(articles).where(lt(articles.publishedAt, cutoff)).returning({ id: articles.id });
  return deleted.length;
}

/** Looks up the icon of every active source still without one; failures are retried on the next run. */
export async function refreshMissingLogos(db: Database): Promise<{ checked: number; found: number }> {
  const missing = await db
    .select({ id: sources.id, baseUrl: sources.baseUrl })
    .from(sources)
    .where(and(eq(sources.isActive, true), isNull(sources.logoUrl)));

  let found = 0;
  const worker = async () => {
    for (let next = missing.shift(); next; next = missing.shift()) {
      const logoUrl = await findSourceLogo(next.baseUrl);
      if (!logoUrl) continue;
      await db.update(sources).set({ logoUrl }).where(eq(sources.id, next.id));
      found++;
    }
  };
  const checked = missing.length;
  await Promise.all(Array.from({ length: FEED_CONCURRENCY }, worker));
  return { checked, found };
}

/** Rows tagged per fetch run: the backlog after a deploy is cleared in a few runs without a long transaction. */
const PLACE_BACKLOG_BATCH = 500;

/**
 * Tags stories stored before places existed (places is null). Runs after every fetch, so a deploy needs
 * no manual step: the backlog shrinks by one batch per run and the query is empty afterwards.
 */
export async function tagMissingPlaces(db: Database, batch = PLACE_BACKLOG_BATCH): Promise<number> {
  const missing = await db
    .select({ id: articles.id, title: articles.title, summary: articles.summary, url: articles.url })
    .from(articles)
    .where(isNull(articles.places))
    .limit(batch);
  for (const story of missing) {
    await db.update(articles).set({ places: findPlaces(story) }).where(eq(articles.id, story.id));
  }
  return missing.length;
}

export const JOB_NAMES = ["fetch", "cleanup"] as const;
export type JobName = (typeof JOB_NAMES)[number];

export function isJobName(value: string): value is JobName {
  return (JOB_NAMES as readonly string[]).includes(value);
}

/** The slice of a logger the jobs use: Fastify's pino logger fits, and so does a console wrapper. */
export interface JobLogger {
  info(data: object, message?: string): void;
  warn(data: object, message?: string): void;
  error(data: object, message?: string): void;
}

export interface JobRunner {
  /** Runs the job unless the same job is already running; resolves when it is done. */
  run(job: JobName): Promise<{ started: boolean }>;
  isRunning(job: JobName): boolean;
}

/**
 * The periodic work, in one place for the three ways it can be triggered: the in-process cron,
 * the /api/cron endpoint called by the host's cron, and the run-jobs CLI.
 */
export function createJobRunner(db: Database, logger: JobLogger): JobRunner {
  const running = new Set<JobName>();

  const fetch = async () => {
    const results = await fetchDueFeeds(db);
    if (results.length > 0) logFetchSummary(logger, results);
    const tagged = await tagMissingPlaces(db);
    if (tagged > 0) logger.info({ tagged }, "Places found for stored stories");
  };

  const logos = async () => {
    const result = await refreshMissingLogos(db);
    if (result.checked > 0) logger.info(result, "Source logos refreshed");
  };

  const cleanup = async () => {
    const deleted = await deleteExpiredArticles(db, config.retentionDays);
    logger.info({ deleted, retentionDays: config.retentionDays }, "Expired articles removed");
    await logos();
  };

  const jobs: Record<JobName, () => Promise<void>> = { fetch, cleanup };

  return {
    isRunning: (job) => running.has(job),
    async run(job) {
      if (running.has(job)) return { started: false };
      running.add(job);
      try {
        await jobs[job]();
      } catch (error) {
        logger.error({ err: error, job }, "Scheduled job failed");
      } finally {
        running.delete(job);
      }
      return { started: true };
    },
  };
}

export function startScheduler(runner: JobRunner): () => void {
  const fetchTask = cron.schedule(config.schedulerTickCron, () => void runner.run("fetch"));
  const cleanupTask = cron.schedule(config.cleanupCron, () => void runner.run("cleanup"));
  void runner.run("fetch");
  // Also fills in the logo of a source added since the last run
  void runner.run("cleanup");

  return () => {
    void fetchTask.stop();
    void cleanupTask.stop();
  };
}

function logFetchSummary(logger: JobLogger, results: FeedRunResult[]): void {
  const failures = results.filter((result) => result.error);
  const inserted = results.reduce((total, result) => total + result.inserted, 0);
  logger.info({ feeds: results.length, inserted, failures: failures.length }, "Feed fetch cycle completed");
  for (const failure of failures) {
    logger.warn({ feedId: failure.feedId, error: failure.error }, "Feed fetch failed");
  }
}

import type { Feed } from "../db/schema.js";

const MAX_BACKOFF_EXPONENT = 4;

export interface ScheduledFeed {
  feed: Feed;
  fetchIntervalMinutes: number;
}

/** Failing feeds are retried less often (interval × 2^failures, capped) to avoid hammering broken sites. */
export function isFeedDue({ feed, fetchIntervalMinutes }: ScheduledFeed, now: Date): boolean {
  if (!feed.lastFetchedAt) return true;

  const backoffFactor = 2 ** Math.min(feed.consecutiveFailures, MAX_BACKOFF_EXPONENT);
  const nextRunAt = feed.lastFetchedAt.getTime() + fetchIntervalMinutes * backoffFactor * 60_000;
  return nextRunAt <= now.getTime();
}

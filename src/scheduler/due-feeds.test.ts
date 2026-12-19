import { describe, expect, it } from "vitest";
import type { Feed } from "../db/schema.js";
import { isFeedDue } from "./due-feeds.js";

const now = new Date("2026-11-28T12:00:00Z");
const minutesAgo = (minutes: number) => new Date(now.getTime() - minutes * 60_000);

function feed(overrides: Partial<Feed>): Feed {
  return { lastFetchedAt: null, consecutiveFailures: 0, ...overrides } as Feed;
}

describe("isFeedDue", () => {
  it("is due when never fetched", () => {
    expect(isFeedDue({ feed: feed({}), fetchIntervalMinutes: 30 }, now)).toBe(true);
  });

  it("respects the source interval", () => {
    expect(isFeedDue({ feed: feed({ lastFetchedAt: minutesAgo(20) }), fetchIntervalMinutes: 30 }, now)).toBe(false);
    expect(isFeedDue({ feed: feed({ lastFetchedAt: minutesAgo(30) }), fetchIntervalMinutes: 30 }, now)).toBe(true);
  });

  it("backs off exponentially after failures", () => {
    const failing = feed({ lastFetchedAt: minutesAgo(90), consecutiveFailures: 2 });
    expect(isFeedDue({ feed: failing, fetchIntervalMinutes: 30 }, now)).toBe(false);
    expect(isFeedDue({ feed: { ...failing, lastFetchedAt: minutesAgo(120) }, fetchIntervalMinutes: 30 }, now)).toBe(true);
  });
});

import { describe, expect, it } from "vitest";
import { computeInsights, headlineWords, type InsightRow } from "./insights.js";

const now = new Date("2026-12-06T12:00:00Z");
const minutesAgo = (minutes: number) => new Date(now.getTime() - minutes * 60_000);

const row = (overrides: Partial<InsightRow>): InsightRow => ({
  title: "Mercatini di Natale a Merano",
  summary: "BOLZANO. Testo.",
  url: "https://example.org/cronaca/1",
  category: null,
  language: "it",
  publishedAt: minutesAgo(120),
  publishedAtEstimated: false,
  fetchedAt: minutesAgo(100),
  hasImage: true,
  source: "Alto Adige",
  ...overrides,
});

describe("computeInsights", () => {
  it("separates the last 24 hours from the week and counts active newsrooms", () => {
    const insights = computeInsights(
      [row({}), row({ source: "STOL", language: "de", title: "Weltcupsieg in Gröden" }), row({ publishedAt: minutesAgo(3 * 24 * 60), source: "Salto" })],
      now,
    );
    expect(insights.totals).toMatchObject({ last24h: 2, last7d: 3, sourcesActive24h: 2, sourcesTotal7d: 3 });
  });

  it("measures the lag on real timestamps only, leaving out backlog imports", () => {
    const insights = computeInsights(
      [
        row({ publishedAt: minutesAgo(60), fetchedAt: minutesAgo(50) }),
        row({ publishedAt: minutesAgo(60), fetchedAt: minutesAgo(30) }),
        row({ publishedAt: minutesAgo(60), fetchedAt: minutesAgo(0), publishedAtEstimated: true }),
        row({ publishedAt: minutesAgo(5000), fetchedAt: minutesAgo(0) }),
      ],
      now,
    );
    expect(insights.lag).toEqual({ median: 10, p90: 30, sample: 2 });
  });

  it("places each article in its Bolzano hour on a seven-day grid", () => {
    // 12:00 UTC on 6 December is 13:00 in Bolzano
    const insights = computeInsights([row({ publishedAt: now })], now);
    expect(insights.heatmap).toHaveLength(7);
    expect(insights.heatmap.at(-1)).toMatchObject({ day: "2026-12-06" });
    expect(insights.heatmap.at(-1)?.hours[13]).toBe(1);
  });

  it("counts towns in headlines, not in the dateline of the summary", () => {
    const insights = computeInsights([row({}), row({ title: "Nuovo ponte a Brixen" })], now);
    expect(insights.places).toEqual([
      { name: "Merano · Meran", count: 1 },
      { name: "Bressanone · Brixen", count: 1 },
    ]);
  });
});

describe("words of the day", () => {
  it("shows each word as the headlines spell it, accents and capitals included", () => {
    const titles = ["Attentäter gefasst", "Der Attentäter schweigt", "ATTENTÄTER vor Gericht"];
    const insights = computeInsights(titles.map((title) => row({ title, language: "de", source: "STOL" })), now);
    expect(insights.words.de[0]).toEqual({ word: "Attentäter", count: 3 });
  });
});

describe("headlineWords", () => {
  it("drops stopwords, months, place names and short words", () => {
    expect(headlineWords("Natale a Bolzano: i mercatini di dicembre sono aperti")).toEqual(["natale", "mercatini", "aperti"]);
  });
});

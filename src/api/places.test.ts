import { describe, expect, it } from "vitest";
import { countPlaces } from "./places.js";
import { searchTerms } from "./articles-query.js";

const now = new Date("2026-12-19T12:00:00Z");
const hoursAgo = (hours: number) => new Date(now.getTime() - hours * 60 * 60_000);

describe("countPlaces", () => {
  it("counts a story once per district, even when it names the district and two of its towns", () => {
    const districts = countPlaces(
      [
        { publishedAt: hoursAgo(2), places: ["val-pusteria", "brunico", "dobbiaco"] },
        { publishedAt: hoursAgo(30), places: ["brunico"] },
        { publishedAt: hoursAgo(5), places: ["merano"] },
      ],
      now,
    );
    const pusteria = districts.find((district) => district.slug === "val-pusteria")!;
    expect(pusteria).toMatchObject({ today: 1, week: 2 });
    expect(pusteria.municipalities.find((municipality) => municipality.slug === "brunico")).toMatchObject({ today: 1, week: 2 });
    expect(districts.find((district) => district.slug === "burgraviato")).toMatchObject({ today: 1, week: 1 });
    expect(districts.find((district) => district.slug === "val-venosta")).toMatchObject({ today: 0, week: 0 });
  });
});

describe("searchTerms", () => {
  it("splits a search into words, each with its umlaut spellings", () => {
    expect(searchTerms("Südtirol  Schnee")).toEqual([["südtirol", "suedtirol"], ["schnee"]]);
    expect(searchTerms("suedtirol")).toEqual([["suedtirol", "südtirol"]]);
  });

  it("drops punctuation, one-letter words and anything past six words", () => {
    expect(searchTerms("«Merano», a e")).toEqual([["merano"]]);
    expect(searchTerms("uno due tre quattro cinque sei sette")).toHaveLength(6);
  });
});

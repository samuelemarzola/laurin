import { describe, expect, it } from "vitest";
import { allowsExcerpt, allowsImages, applyPublisherPolicy, parsePublisherPolicies } from "./publisher-policies.js";

describe("parsePublisherPolicies", () => {
  it("reads slug:policy pairs, tolerating spaces and case", () => {
    const rules = parsePublisherPolicies(" stol:solo-titoli , Salto:SENZA-IMMAGINI ");
    expect([...rules]).toEqual([["stol", "solo-titoli"], ["salto", "senza-immagini"]]);
  });

  it("ignores empty input and unknown policies", () => {
    expect(parsePublisherPolicies("").size).toBe(0);
    expect(parsePublisherPolicies("stol:niente,salto").size).toBe(0);
  });
});

describe("applyPublisherPolicy", () => {
  const rules = parsePublisherPolicies("stol:solo-titoli,salto:senza-immagini");
  const story = { title: "Titolo", summary: "Estratto", imageUrl: "https://example.org/a.jpg" };

  it("leaves outlets without rules untouched", () => {
    expect(applyPublisherPolicy("tv33", story, rules)).toEqual(story);
    expect(allowsImages("tv33", rules) && allowsExcerpt("tv33", rules)).toBe(true);
  });

  it("drops only the photo for senza-immagini", () => {
    expect(applyPublisherPolicy("salto", story, rules)).toEqual({ ...story, imageUrl: null });
  });

  it("drops photo and excerpt for solo-titoli", () => {
    expect(applyPublisherPolicy("stol", story, rules)).toEqual({ title: "Titolo", summary: null, imageUrl: null });
  });
});

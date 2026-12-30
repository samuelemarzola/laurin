import { describe, expect, it } from "vitest";
import { attributeOf, findAll, findFirst, parseHtml, textOf } from "./html.js";
import { extractPageImage, extractPageTitle, extractPublishedAt } from "./page-image.js";
import { parseHtmlListing } from "./scraping-ingestor.js";
import { stripHtml } from "./text.js";

describe("html", () => {
  it("finds elements in page order and only inside the given one", () => {
    const page = parseHtml('<article><a href="/1">Uno</a></article><article><a href="/2">Due</a></article>');
    const articles = findAll(page, "article");
    expect(articles.map((article) => attributeOf(findFirst(article, "a"), "href"))).toEqual(["/1", "/2"]);
    expect(findFirst(articles[0]!, "article")).toBeNull();
  });

  it("reads text with its entities, without scripts and styles", () => {
    expect(stripHtml("<p>L&#8217;Adige &amp; <b>Südtirol</b></p><script>track()</script><style>p{}</style>")).toBe("L’Adige & Südtirol");
  });

  it("answers for elements that are not there", () => {
    expect(textOf(null)).toBe("");
    expect(attributeOf(null, "href")).toBeUndefined();
  });
});

/**
 * Laurin reads pages it does not control. These shapes froze or crashed the previous library
 * (GHSA-42h4-gpjh-8xhf, GHSA-qx47-vpjg-465w, GHSA-f3vc-4w2g-4762, GHSA-5pwf-qwq7-cwxj).
 */
describe("hostile pages", () => {
  const DEPTH = 50_000;
  const nested = `Inizio ${"<b>".repeat(DEPTH)}fine${"</i>".repeat(DEPTH)}`;

  it("stops reading a page nested thousands of levels deep, and keeps its beginning", { timeout: 1000 }, () => {
    expect(stripHtml(nested)).toBe("Inizio ");
    expect(extractPageTitle(nested)).toBeNull();
    expect(extractPublishedAt(nested)).toBeNull();
    expect(extractPageImage(nested, "https://example.com")).toBeNull();
  });

  it("reads to the end a page nested deeper than any real one", () => {
    expect(stripHtml(`${"<div>".repeat(900)}fine${"</div>".repeat(900)} e poi`)).toBe("fine e poi");
  });

  it("reads a listing with thousands of items inside nested elements", { timeout: 3000 }, () => {
    const listing = `${"<div>".repeat(900)}${'<i><a href="/x">Titolo</a></i>'.repeat(2_000)}`;
    const scraper = { itemSelector: "i", titleSelector: "a", linkSelector: "a" };
    expect(parseHtmlListing(listing, "https://example.com", scraper)).toHaveLength(1);
  });
});

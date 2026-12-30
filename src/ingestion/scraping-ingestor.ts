import { attributeOf, findAll, findFirst, parseHtml, textOf } from "./html.js";
import { fetchText, type TextFetcher } from "./http.js";
import { upgradeImageUrl } from "./image-url.js";
import { cleanSummary, cleanTitle, parseDate, resolveUrl } from "./text.js";
import type { FeedTarget, Ingestor, RawArticle, ScraperConfig } from "./types.js";

export class ScrapingIngestor implements Ingestor {
  constructor(private readonly fetcher: TextFetcher = fetchText) {}

  async fetch(target: FeedTarget): Promise<RawArticle[]> {
    if (!target.scraperConfig) {
      throw new Error(`Feed ${target.url} uses scraping but has no scraper_config`);
    }
    const html = await this.fetcher(target.url);
    return parseHtmlListing(html, target.url, target.scraperConfig);
  }
}

export function parseHtmlListing(html: string, pageUrl: string, scraper: ScraperConfig): RawArticle[] {
  const seenUrls = new Set<string>();

  return findAll(parseHtml(html), scraper.itemSelector).flatMap((item) => {
    const title = cleanTitle(textOf(findFirst(item, scraper.titleSelector)));
    const url = resolveUrl(attributeOf(findFirst(item, scraper.linkSelector), "href"), pageUrl);
    if (!title || !url || seenUrls.has(url)) return [];
    seenUrls.add(url);

    const image = scraper.imageSelector ? findFirst(item, scraper.imageSelector) : null;
    const imageSource = attributeOf(image, "src") ?? attributeOf(image, "data-src");

    const dateElement = scraper.dateSelector ? findFirst(item, scraper.dateSelector) : null;
    const rawDate = scraper.dateAttribute ? attributeOf(dateElement, scraper.dateAttribute) : textOf(dateElement);

    return [
      {
        title,
        url,
        summary: scraper.summarySelector ? cleanSummary(textOf(findFirst(item, scraper.summarySelector))) : null,
        imageUrl: upgradeImageUrl(resolveUrl(imageSource, pageUrl)),
        publishedAt: parseDate(rawDate),
      },
    ];
  });
}

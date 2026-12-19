import * as cheerio from "cheerio";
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
  const $ = cheerio.load(html);
  const seenUrls = new Set<string>();

  return $(scraper.itemSelector)
    .toArray()
    .flatMap((element) => {
      const item = $(element);
      const title = cleanTitle(item.find(scraper.titleSelector).first().text());
      const url = resolveUrl(item.find(scraper.linkSelector).first().attr("href"), pageUrl);
      if (!title || !url || seenUrls.has(url)) return [];
      seenUrls.add(url);

      const image = scraper.imageSelector ? item.find(scraper.imageSelector).first() : null;
      const imageSource = image?.attr("src") ?? image?.attr("data-src");

      const dateElement = scraper.dateSelector ? item.find(scraper.dateSelector).first() : null;
      const rawDate = scraper.dateAttribute ? dateElement?.attr(scraper.dateAttribute) : dateElement?.text();

      return [
        {
          title,
          url,
          summary: scraper.summarySelector ? cleanSummary(item.find(scraper.summarySelector).first().text()) : null,
          imageUrl: upgradeImageUrl(resolveUrl(imageSource, pageUrl)),
          publishedAt: parseDate(rawDate),
        },
      ];
    });
}

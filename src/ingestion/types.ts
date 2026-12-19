export interface RawArticle {
  title: string;
  url: string;
  summary: string | null;
  imageUrl: string | null;
  publishedAt: Date | null;
  /** Section names the feed attached to the item, when it gives any */
  categories?: string[];
}

export interface ScraperConfig {
  itemSelector: string;
  titleSelector: string;
  linkSelector: string;
  summarySelector?: string;
  imageSelector?: string;
  dateSelector?: string;
  /** Attribute holding the date on dateSelector, e.g. "datetime"; falls back to element text */
  dateAttribute?: string;
}

export interface FeedTarget {
  url: string;
  scraperConfig: ScraperConfig | null;
}

export interface Ingestor {
  fetch(target: FeedTarget): Promise<RawArticle[]>;
}

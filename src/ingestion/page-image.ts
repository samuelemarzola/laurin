import { attributeOf, findFirst, parseHtml, textOf } from "./html.js";
import { fetchOptionalText, type TextFetcher } from "./http.js";
import { normalizeTitle } from "./deduplication.js";
import { upgradeImageUrl } from "./image-url.js";
import { cleanTitle, parseDate, resolveUrl } from "./text.js";

export interface PageDetails {
  imageUrl: string | null;
  publishedAt: Date | null;
  title: string | null;
}

/** Reads an article page for what a feed or a scraped listing left out: its photo, its date, its full title. */
export type PageDetailsFinder = (articleUrl: string) => Promise<PageDetails>;

const IMAGE_SELECTORS: Array<[selector: string, attribute: string]> = [
  ['meta[property="og:image:secure_url"]', "content"],
  ['meta[property="og:image"]', "content"],
  ['meta[name="og:image"]', "content"],
  ['meta[name="twitter:image"]', "content"],
  ['meta[name="twitter:image:src"]', "content"],
  ['meta[property="twitter:image"]', "content"],
  ['link[rel="image_src"]', "href"],
];

/** Share image declared in the page head (og:image and friends). */
export function extractPageImage(html: string, pageUrl: string): string | null {
  const headEnd = html.search(/<\/head>/i);
  const page = parseHtml(headEnd > 0 ? html.slice(0, headEnd) : html);

  for (const [selector, attribute] of IMAGE_SELECTORS) {
    const resolved = upgradeImageUrl(resolveUrl(attributeOf(findFirst(page, selector), attribute), pageUrl));
    if (resolved?.startsWith("http")) return resolved;
  }
  return null;
}

const DATE_SELECTORS: Array<[selector: string, attribute: string]> = [
  ['meta[property="article:published_time"]', "content"],
  ['meta[itemprop="datePublished"]', "content"],
  ['meta[name="date"]', "content"],
  ['meta[name="pubdate"]', "content"],
  ["time[datetime]", "datetime"],
];

/** Publication date from the usual meta tags, JSON-LD or a <time> element; never in the future. */
export function extractPublishedAt(html: string, now: Date = new Date()): Date | null {
  const page = parseHtml(html);
  const candidates = DATE_SELECTORS.map(([selector, attribute]) => attributeOf(findFirst(page, selector), attribute));
  candidates.push(html.match(/"datePublished"\s*:\s*"([^"]+)"/)?.[1]);

  for (const candidate of candidates) {
    const date = parseDate(candidate);
    if (date && date <= now) return date;
  }
  return null;
}

/** og:title or <title>, without a trailing " - Site name" / " | Site name". */
export function extractPageTitle(html: string): string | null {
  const page = parseHtml(html);
  const raw = attributeOf(findFirst(page, 'meta[property="og:title"]'), "content") ?? textOf(findFirst(page, "title"));
  const title = cleanTitle(raw);
  if (!title) return null;

  const parts = title.split(/\s+[-|–—]\s+/);
  return parts.length > 1 ? parts.slice(0, -1).join(" - ") : title;
}

const TRUNCATION = /\s*(?:…|\.{3})\s*(?:leggi|weiterlesen|continua)?\s*$/i;

/** Listings often cut headlines ("Kompatscher a Forum ONU: l'Alto Adige lo... LEGGI"). */
export function isTruncatedTitle(title: string): boolean {
  return TRUNCATION.test(title);
}

/** The page title replaces a cut headline only when it starts with the same words. */
export function completeTitle(listingTitle: string, pageTitle: string | null): string {
  if (!pageTitle || !isTruncatedTitle(listingTitle)) return listingTitle;
  const prefix = normalizeTitle(listingTitle.replace(TRUNCATION, ""));
  return prefix && normalizeTitle(pageTitle).startsWith(prefix) ? pageTitle : listingTitle;
}

export function createPageDetailsFinder(fetcher: TextFetcher = fetchOptionalText): PageDetailsFinder {
  return async (articleUrl) => {
    try {
      const html = await fetcher(articleUrl);
      return { imageUrl: extractPageImage(html, articleUrl), publishedAt: extractPublishedAt(html), title: extractPageTitle(html) };
    } catch {
      return { imageUrl: null, publishedAt: null, title: null };
    }
  };
}

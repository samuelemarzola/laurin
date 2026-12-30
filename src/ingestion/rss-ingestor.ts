import Parser from "rss-parser";
import { attributeOf, findFirst, parseHtml } from "./html.js";
import { fetchText, type TextFetcher } from "./http.js";
import { upgradeImageUrl } from "./image-url.js";
import { cleanSummary, cleanTitle, parseDate, resolveUrl } from "./text.js";
import type { FeedTarget, Ingestor, RawArticle } from "./types.js";

interface MediaNode {
  $?: { url?: string; medium?: string; type?: string };
}

interface FeedItem {
  title?: string;
  link?: string;
  guid?: string;
  isoDate?: string;
  pubDate?: string;
  contentSnippet?: string;
  content?: string;
  summary?: string;
  contentEncoded?: string;
  enclosure?: { url?: string; type?: string };
  mediaContent?: MediaNode | MediaNode[];
  mediaThumbnail?: MediaNode | MediaNode[];
  categories?: unknown[];
}

const parser = new Parser<Record<string, unknown>, FeedItem>({
  customFields: {
    item: [
      ["media:content", "mediaContent", { keepArray: true }],
      ["media:thumbnail", "mediaThumbnail", { keepArray: true }],
      ["content:encoded", "contentEncoded"],
    ],
  },
});

export class RssIngestor implements Ingestor {
  constructor(private readonly fetcher: TextFetcher = fetchText) {}

  async fetch(target: FeedTarget): Promise<RawArticle[]> {
    const xml = await this.fetcher(target.url);
    return parseRss(xml, target.url);
  }
}

export async function parseRss(xml: string, feedUrl: string): Promise<RawArticle[]> {
  const feed = await parser.parseString(xml);

  return feed.items.flatMap((item) => {
    const url = resolveUrl(item.link ?? item.guid, feedUrl);
    const title = item.title ? cleanTitle(item.title) : "";
    if (!url || !title) return [];

    return [
      {
        title,
        url,
        summary: cleanSummary(item.contentSnippet ?? item.summary ?? item.content),
        imageUrl: extractImageUrl(item, feedUrl),
        publishedAt: parseDate(item.isoDate ?? item.pubDate),
        ...feedCategories(item.categories),
      },
    ];
  });
}

function extractImageUrl(item: FeedItem, feedUrl: string): string | null {
  const candidates = [
    ...asArray(item.mediaContent).filter(isImageMedia).map((node) => node.$?.url),
    ...asArray(item.mediaThumbnail).map((node) => node.$?.url),
    item.enclosure?.type?.startsWith("image/") ? item.enclosure.url : undefined,
    firstImageInHtml(item.contentEncoded ?? item.content),
  ];

  for (const candidate of candidates) {
    const photo = upgradeImageUrl(resolveUrl(candidate, feedUrl));
    if (photo) return photo;
  }
  return null;
}

function isImageMedia(node: MediaNode): boolean {
  const { medium, type } = node.$ ?? {};
  return medium === "image" || Boolean(type?.startsWith("image/")) || (!medium && !type);
}

function firstImageInHtml(html: string | undefined): string | undefined {
  if (!html?.includes("<img")) return undefined;
  return attributeOf(findFirst(parseHtml(html), "img"), "src");
}

function asArray<T>(value: T | T[] | undefined): T[] {
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

/** rss-parser gives categories as strings, or as { _: name } when the tag has attributes. */
function feedCategories(values: unknown[] | undefined): { categories?: string[] } {
  const categories = (values ?? [])
    .map((value) => (typeof value === "string" ? value : (value as { _?: unknown } | null)?._))
    .filter((value): value is string => typeof value === "string" && value.trim().length > 0)
    .slice(0, 10);
  return categories.length > 0 ? { categories } : {};
}

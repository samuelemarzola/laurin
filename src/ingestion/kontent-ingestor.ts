/**
 * Reads news published through Kontent.ai's public Delivery API.
 *
 * Why this exists: the Province of Bolzano's newsroom (news.provincia.bz.it) dropped its RSS feeds when it
 * moved to a JavaScript front end; the same news now comes from Kontent.ai as JSON. The Delivery API is
 * public and read-only, so it needs no key, and it is exactly what the Province's own pages load.
 *
 * The feed URL is the Delivery API query itself (type, order, limit, language), so each language is
 * simply one more feed row, like any RSS feed.
 */
import { fetchText, type TextFetcher } from "./http.js";
import { cleanSummary, cleanTitle, parseDate } from "./text.js";
import type { FeedTarget, Ingestor, RawArticle } from "./types.js";

interface KontentAsset {
  url?: string;
}

interface KontentNewsItem {
  system: { language: string };
  elements: {
    title?: { value?: string };
    subtitle?: { value?: string };
    url?: { value?: string };
    date?: { value?: string | null };
    main_image?: { value?: KontentAsset[] };
    news_categories?: { value?: { name?: string }[] };
  };
}

interface KontentResponse {
  items?: KontentNewsItem[];
}

/**
 * Where each language's article pages live. The API returns only a slug, so the public link is built here;
 * the three hostnames are the Province's own (Italian, German and Ladin spellings of its name).
 */
const ARTICLE_BASE_BY_LANGUAGE: Record<string, string> = {
  it: "https://news.provincia.bz.it/it/news/",
  de: "https://news.provinz.bz.it/de/news/",
  lld: "https://news.provinzia.bz.it/lld/news/",
};

/** Category names come as "Deutsch|Italiano|Ladin": this is each language's position in that string. */
const CATEGORY_LABEL_INDEX: Record<string, number> = { de: 0, it: 1, lld: 2 };

/**
 * The weekly media calendar ("Appuntamenti per i media", "Medientermine") lists press appointments
 * for journalists, not news for readers, so it is left out.
 */
const PRESS_CALENDAR = /^(appuntamenti per i media|medientermine|apuntamenc por i media)/i;

export class KontentIngestor implements Ingestor {
  constructor(private readonly fetcher: TextFetcher = fetchText) {}

  async fetch(target: FeedTarget): Promise<RawArticle[]> {
    const body = JSON.parse(await this.fetcher(target.url)) as KontentResponse;
    return (body.items ?? []).flatMap((item) => {
      const article = toRawArticle(item);
      return article ? [article] : [];
    });
  }
}

/** One Delivery API item to the shape every ingestor returns; null when it cannot be linked or is not news. */
function toRawArticle(item: KontentNewsItem): RawArticle | null {
  const { elements } = item;
  const base = ARTICLE_BASE_BY_LANGUAGE[item.system.language];
  const slug = elements.url?.value;
  const title = cleanTitle(elements.title?.value ?? "");
  if (!base || !slug || !title || PRESS_CALENDAR.test(title)) return null;

  const labelIndex = CATEGORY_LABEL_INDEX[item.system.language] ?? 0;
  const categories = (elements.news_categories?.value ?? [])
    .map((category) => category.name?.split("|")[labelIndex]?.trim())
    .filter((name): name is string => Boolean(name));

  return {
    title,
    url: new URL(slug, base).toString(),
    summary: cleanSummary(elements.subtitle?.value),
    imageUrl: elements.main_image?.value?.[0]?.url ?? null,
    publishedAt: parseDate(elements.date?.value ?? null),
    categories,
  };
}

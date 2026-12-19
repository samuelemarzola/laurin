import { and, arrayOverlaps, desc, eq, ilike, inArray, lt, or, type SQL } from "drizzle-orm";
import type { Database } from "../db/client.js";
import { articles, languageEnum, sources, type Language } from "../db/schema.js";
import { logoPath } from "./logo-proxy.js";
import { applyPublisherPolicy } from "../sources/publisher-policies.js";
import { upgradeImageUrl } from "../ingestion/image-url.js";
import { mentionsSouthTyrol } from "../ingestion/topic.js";
import { placeTagsFor } from "../places/gazetteer.js";

export interface ArticleFilters {
  languages: Language[];
  sourceSlugs: string[];
  category?: string;
  /** A municipality or district slug (src/places/gazetteer.ts); a district includes its municipalities */
  place?: string;
  /** Free text: every word must appear in the headline or the summary */
  query?: string;
  cursor?: ArticleCursor;
  limit: number;
}

export interface ArticleCursor {
  publishedAt: Date;
  id: number;
}

export interface ArticleListItem {
  id: number;
  title: string;
  summary: string | null;
  url: string;
  imageUrl: string | null;
  language: Language;
  category: string | null;
  /** Names a South Tyrolean place, institution or figure: the page ranks these first in local topics */
  local: boolean;
  /** Municipality and district slugs the story is about; empty when none was found */
  places: string[];
  contentType: string;
  publishedAt: Date;
  publishedAtEstimated: boolean;
  source: { slug: string; name: string; type: string; logoUrl: string | null };
}

export async function listArticles(
  db: Database,
  filters: ArticleFilters,
): Promise<{ items: ArticleListItem[]; nextCursor: string | null }> {
  const conditions: SQL[] = [eq(sources.isActive, true)];
  if (filters.languages.length > 0) conditions.push(inArray(articles.language, filters.languages));
  if (filters.sourceSlugs.length > 0) conditions.push(inArray(sources.slug, filters.sourceSlugs));
  if (filters.category) conditions.push(eq(articles.category, filters.category));
  if (filters.place) conditions.push(arrayOverlaps(articles.places, placeTagsFor(filters.place)));
  if (filters.query) conditions.push(...searchConditions(filters.query));
  if (filters.cursor) conditions.push(isBeforeCursor(filters.cursor));

  const rows = await db
    .select({
      id: articles.id,
      title: articles.title,
      summary: articles.summary,
      url: articles.url,
      imageUrl: articles.imageUrl,
      language: articles.language,
      category: articles.category,
      places: articles.places,
      contentType: articles.contentType,
      publishedAt: articles.publishedAt,
      publishedAtEstimated: articles.publishedAtEstimated,
      sourceSlug: sources.slug,
      sourceName: sources.name,
      sourceType: sources.sourceType,
      sourceLogoUrl: sources.logoUrl,
    })
    .from(articles)
    .innerJoin(sources, eq(articles.sourceId, sources.id))
    .where(and(...conditions))
    .orderBy(desc(articles.publishedAt), desc(articles.id))
    .limit(filters.limit + 1);

  const hasMore = rows.length > filters.limit;
  const page = rows.slice(0, filters.limit);
  const last = page.at(-1);

  return {
    items: page.map(({ sourceSlug, sourceName, sourceType, sourceLogoUrl, ...article }) => ({
      // What the outlet allows to be shown (PUBLISHER_POLICIES): may drop the excerpt or the photo
      ...applyPublisherPolicy(sourceSlug, {
        ...article,
        // Rows stored before the rewrites existed still get the full-size photo (or none, if it was an icon)
        imageUrl: upgradeImageUrl(article.imageUrl),
      }),
      places: article.places ?? [],
      local: mentionsSouthTyrol(`${article.title} ${article.summary ?? ""}`),
      source: { slug: sourceSlug, name: sourceName, type: sourceType, logoUrl: logoPath(sourceSlug, sourceLogoUrl) },
    })),
    nextCursor: hasMore && last ? encodeCursor({ publishedAt: last.publishedAt, id: last.id }) : null,
  };
}

/** Words of a search, at most this many: a longer query is a sentence, and each word costs a scan. */
const MAX_SEARCH_WORDS = 6;

/**
 * The words of a search, each with the spellings it may appear in: South Tyrolean German is written
 * both "Südtirol" and "Suedtirol", so either form finds both.
 */
export function searchTerms(query: string): string[][] {
  const words = query
    .split(/[\s,;:!?"«»()]+/)
    .map((word) => word.trim().replace(/^['’.-]+|['’.-]+$/g, ""))
    .filter((word) => word.length >= 2)
    .slice(0, MAX_SEARCH_WORDS);
  return words.map((word) => {
    const lower = word.toLowerCase();
    const spelledOut = lower.replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss");
    const withUmlauts = lower.replace(/ae/g, "ä").replace(/oe/g, "ö").replace(/ue/g, "ü");
    return [...new Set([lower, spelledOut, withUmlauts])];
  });
}

function likePattern(word: string): string {
  return `%${word.replace(/[\\%_]/g, (character) => `\\${character}`)}%`;
}

/** One condition per word: the word, in any of its spellings, in the headline or the summary. */
function searchConditions(query: string): SQL[] {
  return searchTerms(query).map((spellings) =>
    or(...spellings.flatMap((spelling) => [ilike(articles.title, likePattern(spelling)), ilike(articles.summary, likePattern(spelling))]))!,
  );
}

function isBeforeCursor(cursor: ArticleCursor): SQL {
  return or(
    lt(articles.publishedAt, cursor.publishedAt),
    and(eq(articles.publishedAt, cursor.publishedAt), lt(articles.id, cursor.id)),
  )!;
}

export function encodeCursor(cursor: ArticleCursor): string {
  return Buffer.from(`${cursor.publishedAt.toISOString()}|${cursor.id}`).toString("base64url");
}

export function decodeCursor(value: string): ArticleCursor | null {
  const [isoDate, rawId] = Buffer.from(value, "base64url").toString("utf8").split("|");
  const publishedAt = new Date(isoDate ?? "");
  const id = Number(rawId);
  if (Number.isNaN(publishedAt.getTime()) || !Number.isInteger(id)) return null;
  return { publishedAt, id };
}

export function parseLanguages(value: string | undefined): Language[] {
  if (!value) return [];
  const allowed = new Set<string>(languageEnum.enumValues);
  return value.split(",").filter((language): language is Language => allowed.has(language));
}

export function parseList(value: string | undefined): string[] {
  return value ? value.split(",").map((item) => item.trim()).filter(Boolean) : [];
}

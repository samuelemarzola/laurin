import { and, desc, eq, inArray, lt, or, type SQL } from "drizzle-orm";
import type { Database } from "../db/client.js";
import { articles, languageEnum, sources, type Language } from "../db/schema.js";
import { logoPath } from "./logo-proxy.js";
import { upgradeImageUrl } from "../ingestion/image-url.js";
import { mentionsSouthTyrol } from "../ingestion/topic.js";

export interface ArticleFilters {
  languages: Language[];
  sourceSlugs: string[];
  category?: string;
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
      ...article,
      // Rows stored before the rewrites existed still get the full-size photo (or none, if it was an icon)
      imageUrl: upgradeImageUrl(article.imageUrl),
      local: mentionsSouthTyrol(`${article.title} ${article.summary ?? ""}`),
      source: { slug: sourceSlug, name: sourceName, type: sourceType, logoUrl: logoPath(sourceSlug, sourceLogoUrl) },
    })),
    nextCursor: hasMore && last ? encodeCursor({ publishedAt: last.publishedAt, id: last.id }) : null,
  };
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

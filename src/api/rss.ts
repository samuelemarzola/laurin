/**
 * GET /rss.xml: the latest stories as an RSS 2.0 feed, with the same filters as the page
 * (?lang=it&fonti=stol,salto&tema=politica&luogo=merano&q=brennero).
 *
 * Why: a feed per place or per search is a free press review. Anyone can follow "Merano" or "A22" in a
 * reader or an alert tool, and every item still links to the outlet that wrote the story: Laurin adds
 * the headline and the newsroom's name, nothing more, exactly as on the page.
 */
import type { FastifyInstance } from "fastify";
import type { Database } from "../db/client.js";
import { DISTRICTS, MUNICIPALITIES, isKnownPlace } from "../places/gazetteer.js";
import { listArticles, parseLanguages, parseList, type ArticleListItem } from "./articles-query.js";
import { publicOrigin } from "./seo.js";

const FEED_SIZE = 50;

interface RssQuerystring {
  lang?: string;
  fonti?: string;
  tema?: string;
  luogo?: string;
  q?: string;
}

const TOPIC_NAMES: Record<string, string> = {
  cronaca: "Cronaca",
  politica: "Politica",
  economia: "Economia e lavoro",
  societa: "Società, scuola e salute",
  cultura: "Cultura e tempo libero",
  sport: "Sport",
  mondo: "Italia e mondo",
};

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
    // XML 1.0 forbids most control characters; a stray one from a feed would break every reader
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
}

function placeName(slug: string): string | undefined {
  const entry = DISTRICTS.find((district) => district.slug === slug) ?? MUNICIPALITIES.find((municipality) => municipality.slug === slug);
  return entry ? `${entry.name.it} / ${entry.name.de}` : undefined;
}

/** "Laurin · Merano / Meran · Politica · «Brennero»": the feed says what it follows. */
export function feedTitle(query: RssQuerystring): string {
  const parts = ["Laurin"];
  const place = query.luogo ? placeName(query.luogo) : undefined;
  if (place) parts.push(place);
  if (query.tema && TOPIC_NAMES[query.tema]) parts.push(TOPIC_NAMES[query.tema]!);
  if (query.q?.trim()) parts.push(`«${query.q.trim()}»`);
  if (parts.length === 1) parts.push("Le notizie dell'Alto Adige / Südtirols Nachrichten");
  return parts.join(" · ");
}

function itemXml(article: ArticleListItem): string {
  const description = article.summary ? `<description>${escapeXml(article.summary)}</description>` : "";
  return [
    "<item>",
    `<title>${escapeXml(article.title)}</title>`,
    `<link>${escapeXml(article.url)}</link>`,
    `<guid isPermaLink="true">${escapeXml(article.url)}</guid>`,
    `<pubDate>${new Date(article.publishedAt).toUTCString()}</pubDate>`,
    `<source url="${escapeXml(article.url)}">${escapeXml(article.source.name)}</source>`,
    `<dc:creator>${escapeXml(article.source.name)}</dc:creator>`,
    description,
    "</item>",
  ].join("");
}

export function renderRss(items: readonly ArticleListItem[], query: RssQuerystring, siteUrl: string, feedUrl: string): string {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">',
    "<channel>",
    `<title>${escapeXml(feedTitle(query))}</title>`,
    `<link>${escapeXml(siteUrl)}</link>`,
    `<atom:link href="${escapeXml(feedUrl)}" rel="self" type="application/rss+xml"/>`,
    "<description>Titoli delle redazioni dell'Alto Adige, ognuno con il link all'articolo sul sito di chi l'ha scritto.</description>",
    "<language>it</language>",
    "<ttl>15</ttl>",
    ...items.map(itemXml),
    "</channel>",
    "</rss>",
  ].join("\n");
}

export function registerRssRoute(app: FastifyInstance, db: Database): void {
  app.get<{ Querystring: RssQuerystring }>(
    "/rss.xml",
    {
      schema: {
        querystring: {
          type: "object",
          properties: {
            lang: { type: "string", maxLength: 20 },
            fonti: { type: "string", maxLength: 500 },
            tema: { type: "string", maxLength: 50 },
            luogo: { type: "string", maxLength: 60 },
            q: { type: "string", maxLength: 100 },
          },
        },
      },
    },
    async (request, reply) => {
      const query = request.query;
      if (query.luogo && !isKnownPlace(query.luogo)) return reply.code(404).send({ error: "Unknown place" });

      const { items } = await listArticles(db, {
        languages: parseLanguages(query.lang),
        sourceSlugs: parseList(query.fonti),
        category: query.tema || undefined,
        place: query.luogo || undefined,
        query: query.q?.trim() || undefined,
        limit: FEED_SIZE,
      });
      const origin = publicOrigin(request);
      reply.header("Cache-Control", "public, max-age=300");
      return reply.type("application/rss+xml; charset=utf-8").send(renderRss(items, query, `${origin}/`, `${origin}${request.url}`));
    },
  );
}

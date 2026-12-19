import { wordmarkPath } from "./wordmarks.js";
import { count, eq, sql } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { config } from "../config.js";
import type { Database } from "../db/client.js";
import { articles, feeds, publisherGroups, sources } from "../db/schema.js";
import { decodeCursor, listArticles, parseLanguages, parseList } from "./articles-query.js";
import { registerImageProxy } from "./image-proxy.js";
import { logoPath, registerLogoProxy } from "./logo-proxy.js";
import { registerStatsRoute } from "./stats.js";
import { registerInsightsRoute } from "./insights.js";
import { registerTodayRoute } from "./today.js";
import { registerPlacesRoute } from "./places.js";
import { registerRssRoute } from "./rss.js";
import { registerSeoRoutes } from "./seo.js";
import { isKnownPlace } from "../places/gazetteer.js";

const DEFAULT_PAGE_SIZE = 30;
const MAX_PAGE_SIZE = 100;

interface ArticlesQuerystring {
  lang?: string;
  source?: string;
  category?: string;
  place?: string;
  q?: string;
  cursor?: string;
  limit?: number;
}

export async function registerApiRoutes(app: FastifyInstance, db: Database): Promise<void> {
  app.get("/api/health", async () => ({ status: "ok" }));

  // What the page needs to know about this deployment; analytics stays off unless an endpoint is set
  app.get("/api/site-config", async (_request, reply) => {
    reply.header("Cache-Control", "public, max-age=300");
    return { analytics: config.goatcounterEndpoint ? { endpoint: config.goatcounterEndpoint } : null };
  });
  registerStatsRoute(app, db);
  registerInsightsRoute(app, db);
  registerTodayRoute(app);
  registerPlacesRoute(app, db);
  registerRssRoute(app, db);
  registerSeoRoutes(app, db);
  await registerLogoProxy(app, db);
  await registerImageProxy(app, db);

  app.get<{ Querystring: ArticlesQuerystring }>(
    "/api/articles",
    {
      schema: {
        querystring: {
          type: "object",
          properties: {
            lang: { type: "string", maxLength: 20 },
            source: { type: "string", maxLength: 500 },
            category: { type: "string", maxLength: 50 },
            place: { type: "string", maxLength: 60 },
            q: { type: "string", maxLength: 100 },
            cursor: { type: "string", maxLength: 200 },
            limit: { type: "integer", minimum: 1, maximum: MAX_PAGE_SIZE, default: DEFAULT_PAGE_SIZE },
          },
          additionalProperties: false,
        },
      },
    },
    async (request, reply) => {
      const { lang, source, category, place, q, cursor, limit = DEFAULT_PAGE_SIZE } = request.query;
      const decodedCursor = cursor ? decodeCursor(cursor) : undefined;
      if (cursor && !decodedCursor) return reply.code(400).send({ error: "Invalid cursor" });
      if (place && !isKnownPlace(place)) return reply.code(400).send({ error: "Unknown place" });

      reply.header("Cache-Control", "public, max-age=60");
      return listArticles(db, {
        languages: parseLanguages(lang),
        sourceSlugs: parseList(source),
        category,
        place: place || undefined,
        query: q?.trim() || undefined,
        cursor: decodedCursor ?? undefined,
        limit,
      });
    },
  );

  app.get("/api/sources", async (_request, reply) => {
    const rows = await db
      .select({
        slug: sources.slug,
        name: sources.name,
        baseUrl: sources.baseUrl,
        logoUrl: sources.logoUrl,
        type: sources.sourceType,
        publisherGroup: publisherGroups.name,
        activeFeeds: count(sql`case when ${feeds.isActive} then 1 end`),
        // Correlated subquery: joining articles here would multiply the feed count
        articlesToday: sql<number>`(select count(*)::int from ${articles} where ${articles.sourceId} = ${sources.id} and ${articles.publishedAt} > now() - interval '24 hours')`,
      })
      .from(sources)
      .leftJoin(publisherGroups, eq(sources.publisherGroupId, publisherGroups.id))
      .leftJoin(feeds, eq(feeds.sourceId, sources.id))
      .where(eq(sources.isActive, true))
      .groupBy(sources.id, publisherGroups.name)
      .orderBy(sources.name);

    reply.header("Cache-Control", "public, max-age=300");
    return rows.map((row) => ({ ...row, logoUrl: logoPath(row.slug, row.logoUrl), wordmarkUrl: wordmarkPath(row.slug) }));
  });

  app.get("/api/status/feeds", async () =>
    db
      .select({
        source: sources.name,
        url: feeds.url,
        language: feeds.language,
        isActive: feeds.isActive,
        lastFetchedAt: feeds.lastFetchedAt,
        lastFetchStatus: feeds.lastFetchStatus,
        lastFetchError: feeds.lastFetchError,
        consecutiveFailures: feeds.consecutiveFailures,
      })
      .from(feeds)
      .innerJoin(sources, eq(feeds.sourceId, sources.id))
      .orderBy(sources.name, feeds.url),
  );
}

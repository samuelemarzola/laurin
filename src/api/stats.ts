import { sql } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import type { Database } from "../db/client.js";

type Language = "it" | "de" | "lld";

export interface SiteStats {
  generatedAt: string;
  newsrooms: number;
  publisherGroups: number;
  feeds: { active: number; healthy: number; rss: number; scraping: number; byLanguage: Record<Language, number> };
  articles: { total: number; last24h: number; byLanguage24h: Record<Language, number>; withImage24h: number; since: string | null };
  /** Articles published in each of the last 24 whole hours, oldest first */
  hourly: { hour: string; it: number; de: number; lld: number }[];
  lastFetchedAt: string | null;
  /** One row per active feed: what the "sala macchine" shows. No URLs or error messages leave the server. */
  machineRoom: { source: string; language: Language; method: "rss" | "scraping"; intervalMinutes: number; lastFetchedAt: string | null; ok: boolean }[];
}

const emptyLanguages = (): Record<Language, number> => ({ it: 0, de: 0, lld: 0 });

const toIso = (value: unknown): string | null => (value ? new Date(value as string).toISOString() : null);

/** Live numbers about Laurin itself, for the homepage panorama and the "Come funziona" page. */
export async function loadStats(db: Database, now = new Date()): Promise<SiteStats> {
  const [counts, feedRows, languageRows, hourRows] = await Promise.all([
    db.execute(sql`
      select
        (select count(*)::int from sources where is_active) as newsrooms,
        (select count(distinct publisher_group_id)::int from sources where is_active and publisher_group_id is not null) as groups,
        (select count(*)::int from articles) as total,
        (select count(*)::int from articles where image_url is not null and published_at > now() - interval '24 hours') as with_image,
        (select min(published_at) from articles) as since,
        (select max(last_fetched_at) from feeds where is_active) as last_fetched`),
    db.execute(sql`
      select s.name as source, f.language, f.ingestion_method as method, s.fetch_interval_minutes as interval,
             f.last_fetched_at, f.last_fetch_status = 'success' as ok
      from feeds f join sources s on s.id = f.source_id
      where f.is_active and s.is_active
      order by s.name, f.language`),
    db.execute(sql`
      select language, count(*)::int as n from articles
      where published_at > now() - interval '24 hours' and published_at <= now()
      group by language`),
    db.execute(sql`
      select date_trunc('hour', published_at) as hour, language, count(*)::int as n from articles
      where published_at >= date_trunc('hour', now()) - interval '23 hours' and published_at <= now()
      group by 1, 2`),
  ]);

  const head = counts.rows[0] as Record<string, unknown>;
  const machineRoom = feedRows.rows.map((row) => ({
    source: String(row.source),
    language: row.language as Language,
    method: row.method as "rss" | "scraping",
    intervalMinutes: Number(row.interval),
    lastFetchedAt: toIso(row.last_fetched_at),
    ok: row.ok === true,
  }));

  const byLanguage24h = emptyLanguages();
  for (const row of languageRows.rows) byLanguage24h[row.language as Language] = Number(row.n);

  const feedsByLanguage = emptyLanguages();
  for (const feed of machineRoom) feedsByLanguage[feed.language] += 1;

  // 24 buckets ending with the current hour, so hours with no news still show as empty
  const currentHour = new Date(now);
  currentHour.setUTCMinutes(0, 0, 0);
  const hourly = Array.from({ length: 24 }, (_, index) => {
    const hour = new Date(currentHour.getTime() - (23 - index) * 3_600_000).toISOString();
    return { hour, it: 0, de: 0, lld: 0 };
  });
  const bucketByHour = new Map(hourly.map((bucket) => [bucket.hour, bucket]));
  for (const row of hourRows.rows) {
    const bucket = bucketByHour.get(new Date(row.hour as string).toISOString());
    if (bucket) bucket[row.language as Language] += Number(row.n);
  }

  return {
    generatedAt: now.toISOString(),
    newsrooms: Number(head.newsrooms),
    publisherGroups: Number(head.groups),
    feeds: {
      active: machineRoom.length,
      healthy: machineRoom.filter((feed) => feed.ok).length,
      rss: machineRoom.filter((feed) => feed.method === "rss").length,
      scraping: machineRoom.filter((feed) => feed.method === "scraping").length,
      byLanguage: feedsByLanguage,
    },
    articles: {
      total: Number(head.total),
      last24h: byLanguage24h.it + byLanguage24h.de + byLanguage24h.lld,
      byLanguage24h,
      withImage24h: Number(head.with_image),
      since: toIso(head.since),
    },
    hourly,
    lastFetchedAt: toIso(head.last_fetched),
    machineRoom,
  };
}

export function registerStatsRoute(app: FastifyInstance, db: Database): void {
  app.get("/api/stats", async (_request, reply) => {
    reply.header("Cache-Control", "public, max-age=60");
    return loadStats(db);
  });
}

import { sql } from "drizzle-orm";
import type { Database } from "./client.js";
import { feeds, publisherGroups, sources } from "./schema.js";
import type { SourceSeed } from "./seed-data.js";

/** Idempotent: updates metadata on re-run but never overrides a feed's is_active once set. */
export async function seedSources(db: Database, seeds: SourceSeed[]): Promise<void> {
  const groupIds = await upsertPublisherGroups(db, seeds);

  for (const seed of seeds) {
    const sourceValues = {
      slug: seed.slug,
      name: seed.name,
      baseUrl: seed.baseUrl,
      sourceType: seed.sourceType,
      publisherGroupId: seed.publisherGroup ? groupIds.get(seed.publisherGroup) : null,
      fetchIntervalMinutes: seed.fetchIntervalMinutes,
      ...(seed.logoUrl ? { logoUrl: seed.logoUrl } : {}),
    };

    const [source] = await db
      .insert(sources)
      .values(sourceValues)
      .onConflictDoUpdate({ target: sources.slug, set: sourceValues })
      .returning({ id: sources.id });
    if (!source) throw new Error(`Failed to upsert source ${seed.slug}`);

    for (const feed of seed.feeds) {
      const feedMetadata = {
        language: feed.language,
        category: feed.category ?? null,
        contentType: feed.contentType ?? "article",
        ingestionMethod: feed.ingestionMethod,
        scraperConfig: feed.scraperConfig ?? null,
        includeKeywords: feed.includeKeywords ? [...feed.includeKeywords] : null,
      };

      await db
        .insert(feeds)
        .values({ sourceId: source.id, url: feed.url, isActive: feed.isActive, ...feedMetadata })
        .onConflictDoUpdate({ target: [feeds.sourceId, feeds.url], set: feedMetadata });
    }
  }
}

async function upsertPublisherGroups(db: Database, seeds: SourceSeed[]): Promise<Map<string, number>> {
  const names = [...new Set(seeds.flatMap((seed) => (seed.publisherGroup ? [seed.publisherGroup] : [])))];
  if (names.length === 0) return new Map();

  const rows = await db
    .insert(publisherGroups)
    .values(names.map((name) => ({ name })))
    .onConflictDoUpdate({ target: publisherGroups.name, set: { name: sql`excluded.name` } })
    .returning();
  return new Map(rows.map((row) => [row.name, row.id]));
}

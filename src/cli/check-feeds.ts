/**
 * Dry run over every feed in the database, active or not: fetches and parses without saving,
 * so candidate URLs can be verified before switching is_active on.
 */
import { eq } from "drizzle-orm";
import { createDatabase } from "../db/client.js";
import { feeds, sources } from "../db/schema.js";
import { createDefaultIngestors } from "../ingestion/feed-processor.js";

const { db, close } = createDatabase();
const ingestors = createDefaultIngestors();

try {
  const rows = await db
    .select({ feed: feeds, sourceName: sources.name })
    .from(feeds)
    .innerJoin(sources, eq(feeds.sourceId, sources.id))
    .orderBy(sources.name);

  const report = [];
  for (const { feed, sourceName } of rows) {
    try {
      const items = await ingestors[feed.ingestionMethod].fetch({ url: feed.url, scraperConfig: feed.scraperConfig });
      report.push({ source: sourceName, active: feed.isActive, items: items.length, sample: items[0]?.title.slice(0, 60) ?? "-", url: feed.url });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const shortMessage = message.replace(` for ${feed.url}`, "");
      report.push({ source: sourceName, active: feed.isActive, items: 0, sample: `ERROR: ${shortMessage.slice(0, 60)}`, url: feed.url });
    }
  }
  console.table(report);
} finally {
  await close();
}

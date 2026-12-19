/**
 * Sorts stored articles into topics. By default only those without one; `--all` re-sorts every article
 * (after the rules change). Feeds with a fixed category are never touched.
 */
import { eq, isNull } from "drizzle-orm";
import { createDatabase } from "../db/client.js";
import { articles, feeds } from "../db/schema.js";
import { classifyTopic } from "../ingestion/topic.js";

const { db, close } = createDatabase();

try {
  const all = process.argv.includes("--all");
  const missing = await db
    .select({ id: articles.id, url: articles.url, title: articles.title, summary: articles.summary, feedCategory: feeds.category })
    .from(articles)
    .leftJoin(feeds, eq(articles.feedId, feeds.id))
    .where(all ? isNull(feeds.category) : isNull(articles.category));
  const counts = new Map<string, number>();
  for (const article of missing) {
    const topic = classifyTopic(article);
    counts.set(topic ?? "(none)", (counts.get(topic ?? "(none)") ?? 0) + 1);
    if (topic || all) await db.update(articles).set({ category: topic }).where(eq(articles.id, article.id));
  }
  console.log(`Topics for ${missing.length} articles:`, Object.fromEntries(counts));
} finally {
  await close();
}

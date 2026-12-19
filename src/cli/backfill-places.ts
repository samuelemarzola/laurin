/**
 * Finds the places of stored stories. By default only those never looked at (places is null; the fetch
 * job does the same in batches); `--all` re-reads every story, after the gazetteer or the rules change.
 */
import { eq, isNull } from "drizzle-orm";
import { createDatabase } from "../db/client.js";
import { articles } from "../db/schema.js";
import { findPlaces } from "../places/match.js";

const { db, close } = createDatabase();

try {
  const all = process.argv.includes("--all");
  const stories = await db
    .select({ id: articles.id, title: articles.title, summary: articles.summary, url: articles.url })
    .from(articles)
    .where(all ? undefined : isNull(articles.places));
  let tagged = 0;
  for (const story of stories) {
    const places = findPlaces(story);
    if (places.length > 0) tagged++;
    await db.update(articles).set({ places }).where(eq(articles.id, story.id));
  }
  console.log(`Places for ${stories.length} stories: ${tagged} name at least one municipality or district.`);
} finally {
  await close();
}

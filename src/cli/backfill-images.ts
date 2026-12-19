/** One-off: looks up the og:image of stored articles that came in without a picture. */
import { eq, isNull } from "drizzle-orm";
import { createDatabase } from "../db/client.js";
import { articles } from "../db/schema.js";
import { createPageDetailsFinder } from "../ingestion/page-image.js";

const CONCURRENCY = 4;
const { db, close } = createDatabase();
const findDetails = createPageDetailsFinder();

try {
  const missing = await db.select({ id: articles.id, url: articles.url }).from(articles).where(isNull(articles.imageUrl));
  const total = missing.length;
  let found = 0;

  const worker = async () => {
    for (let next = missing.shift(); next; next = missing.shift()) {
      const { imageUrl } = await findDetails(next.url);
      if (!imageUrl) continue;
      await db.update(articles).set({ imageUrl }).where(eq(articles.id, next.id));
      found++;
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  console.log(`Images found for ${found} of ${total} articles`);
} finally {
  await close();
}

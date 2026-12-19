import { createDatabase } from "../db/client.js";
import { fetchFeeds, loadActiveFeeds } from "../scheduler/jobs.js";

const { db, close } = createDatabase();
try {
  const results = await fetchFeeds(db, await loadActiveFeeds(db));
  console.table(results);
} finally {
  await close();
}

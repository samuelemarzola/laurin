import { createDatabase } from "../db/client.js";
import { seedSources } from "../db/seed.js";
import { sourceSeeds } from "../db/seed-data.js";

const { db, close } = createDatabase();
try {
  await seedSources(db, sourceSeeds);
  console.log(`Seeded ${sourceSeeds.length} sources`);
} finally {
  await close();
}

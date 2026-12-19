import { createDatabase } from "../db/client.js";
import { runMigrations } from "../db/migrate.js";

const { db, close } = createDatabase();
try {
  await runMigrations(db);
  console.log("Migrations applied");
} finally {
  await close();
}

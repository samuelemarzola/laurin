import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import { config } from "../config.js";
import * as schema from "./schema.js";

export function createDatabase(connectionString = config.databaseUrl) {
  const pool = new pg.Pool({ connectionString, max: config.databasePoolMax });
  const db = drizzle(pool, { schema });
  return { db, close: () => pool.end() };
}

export type Database = ReturnType<typeof createDatabase>["db"];

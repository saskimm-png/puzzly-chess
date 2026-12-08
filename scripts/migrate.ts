import fs from "node:fs";
import path from "node:path";
import { Pool } from "pg";
import { getDb, getDbPath } from "../src/lib/db/sqlite";

async function migrate() {
  // 1. Always initialize local SQLite schema
  getDb();
  console.log(`[db:migrate] SQLite schema initialized at ${getDbPath()}`);

  // 2. If DATABASE_URL is configured (Supabase / PostgreSQL), apply SQL migrations
  const pgUrl = process.env.DATABASE_URL?.trim();
  if (pgUrl) {
    const pool = new Pool({ connectionString: pgUrl, ssl: { rejectUnauthorized: false } });
    const migDir = path.join(process.cwd(), "supabase", "migrations");
    const files = fs
      .readdirSync(migDir)
      .filter((f) => f.endsWith(".sql"))
      .sort();

    for (const file of files) {
      const sql = fs.readFileSync(path.join(migDir, file), "utf8");
      console.log(`[db:migrate] Applying PostgreSQL migration ${file}...`);
      await pool.query(sql);
    }
    await pool.end();
    console.log("[db:migrate] PostgreSQL migrations completed.");
  } else {
    console.log("[db:migrate] DATABASE_URL not set; skipped PostgreSQL remote migrations.");
  }
}

migrate().catch((err) => {
  console.error("[db:migrate] Failed:", err);
  process.exit(1);
});

import { ensureSeeded } from "../src/lib/db/seed";
import { getDb } from "../src/lib/db/sqlite";

ensureSeeded();
const db = getDb();

const counts = {
  users: (db.prepare("SELECT COUNT(*) AS c FROM users").get() as { c: number }).c,
  puzzles: (db.prepare("SELECT COUNT(*) AS c FROM puzzles").get() as { c: number }).c,
  lessons: (db.prepare("SELECT COUNT(*) AS c FROM lessons").get() as { c: number }).c,
  articles: (db.prepare("SELECT COUNT(*) AS c FROM articles").get() as { c: number }).c,
  achievements: (db.prepare("SELECT COUNT(*) AS c FROM achievements").get() as { c: number }).c,
  tournaments: (db.prepare("SELECT COUNT(*) AS c FROM tournaments").get() as { c: number }).c,
};

console.log("[db:seed] Seeded PUZZLY CHESS database:", counts);

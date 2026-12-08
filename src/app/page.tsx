import { getDb } from "@/lib/db/sqlite";
import { ensureSeeded } from "@/lib/db/seed";
import { getIstanbulDateString } from "@/lib/i18n/types";
import { HomeClient } from "@/components/home/HomeClient";

export const dynamic = "force-dynamic";

export default function HomePage() {
  ensureSeeded();
  const db = getDb();

  const stats = {
    users: (db.prepare("SELECT COUNT(*) AS c FROM users").get() as { c: number }).c,
    games: (db.prepare("SELECT COUNT(*) AS c FROM games WHERE status = 'completed'").get() as { c: number }).c,
    puzzlesSolved: (
      db.prepare("SELECT COUNT(*) AS c FROM puzzle_attempts WHERE solved = 1").get() as { c: number }
    ).c,
    tournaments: (db.prepare("SELECT COUNT(*) AS c FROM tournaments").get() as { c: number }).c,
  };

  const today = getIstanbulDateString();
  const daily =
    (db.prepare("SELECT id FROM puzzles WHERE is_daily_date = ? LIMIT 1").get(today) as
      | { id: string }
      | undefined) ??
    (db.prepare("SELECT id FROM puzzles LIMIT 1").get() as { id: string } | undefined);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "PUZZLY CHESS",
    applicationCategory: "GameApplication",
    operatingSystem: "Any",
    description:
      "Play chess online against Stockfish 17 or real players, create private PIN rooms with friends, solve tactical puzzles, and get post-game AI analysis.",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <HomeClient stats={stats} dailyPuzzleId={daily?.id ?? null} />
    </>
  );
}

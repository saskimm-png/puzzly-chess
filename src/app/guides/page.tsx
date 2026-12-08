import type { Metadata } from "next";
import { getDb } from "@/lib/db/sqlite";
import { ensureSeeded } from "@/lib/db/seed";
import { GuidesClient, type ArticleSummaryRow } from "@/components/guides/GuidesClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Chess Guides, Rules, Tactics & Openings",
  description:
    "Learn how to play chess, master opening principles, sharpen tactics, and study endgame techniques with bilingual Turkish and English guides.",
  alternates: {
    canonical: "/guides",
    languages: { tr: "/guides", en: "/guides?lang=en" },
  },
};

export default function GuidesPage() {
  ensureSeeded();
  const articles = getDb()
    .prepare(
      "SELECT id, slug, category, title_tr, title_en, excerpt_tr, excerpt_en FROM articles WHERE published = 1 ORDER BY id ASC"
    )
    .all() as unknown as ArticleSummaryRow[];

  return <GuidesClient articles={articles} />;
}

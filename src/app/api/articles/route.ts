import { NextResponse } from "next/server";
import { getDb } from "@/lib/db/sqlite";
import { ensureSeeded } from "@/lib/db/seed";

export async function GET() {
  ensureSeeded();
  const articles = getDb()
    .prepare(
      `SELECT id, slug, category, title_tr, title_en, excerpt_tr, excerpt_en, seo_title_tr, seo_title_en, seo_desc_tr, seo_desc_en, created_at, updated_at
       FROM articles WHERE published = 1 ORDER BY id ASC`
    )
    .all();

  return NextResponse.json({ articles });
}

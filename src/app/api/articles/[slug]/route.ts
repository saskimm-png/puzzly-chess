import { NextResponse } from "next/server";
import { getDb } from "@/lib/db/sqlite";
import { ensureSeeded } from "@/lib/db/seed";
import { jsonError } from "@/lib/http/api-helpers";

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  ensureSeeded();
  const { slug } = await context.params;
  const article = getDb()
    .prepare("SELECT * FROM articles WHERE slug = ? AND published = 1")
    .get(slug);

  if (!article) {
    return jsonError("Article not found.", 404, "ARTICLE_NOT_FOUND");
  }

  return NextResponse.json({ article });
}

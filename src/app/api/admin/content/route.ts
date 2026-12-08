import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { Chess } from "chess.js";
import { z } from "zod";
import { requireAdminUser, writeAuditLog } from "@/lib/auth/admin-guard";
import { getDb } from "@/lib/db/sqlite";
import { jsonError } from "@/lib/http/api-helpers";

const PuzzleCreateSchema = z.object({
  kind: z.literal("puzzle"),
  titleTr: z.string().min(3).max(120),
  titleEn: z.string().min(3).max(120),
  fen: z.string().min(10),
  movesUci: z.array(z.string().min(4).max(5)).min(1),
  rating: z.number().int().min(400).max(2800).default(1200),
  theme: z.enum(["mate_in_1", "mate_in_2", "mate_in_3", "tactics", "defensive", "endgame", "best_move"]),
  difficulty: z.enum(["beginner", "intermediate", "advanced", "master"]),
  explanationTr: z.string().min(5).max(500),
  explanationEn: z.string().min(5).max(500),
});

const ArticleCreateSchema = z.object({
  kind: z.literal("article"),
  slug: z.string().min(3).max(80).regex(/^[a-z0-9-]+$/),
  category: z.enum(["rules", "openings", "tactics", "strategy", "endgames", "improvement"]),
  titleTr: z.string().min(3).max(160),
  titleEn: z.string().min(3).max(160),
  excerptTr: z.string().min(10).max(300),
  excerptEn: z.string().min(10).max(300),
  contentTr: z.string().min(30),
  contentEn: z.string().min(30),
  published: z.boolean().default(true),
});

export async function POST(req: Request) {
  const admin = await requireAdminUser();
  if (!admin) {
    return jsonError("Administrator access required.", 403, "FORBIDDEN");
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return jsonError("Invalid payload.", 400);
  }

  const db = getDb();

  if (body.kind === "puzzle") {
    const parsed = PuzzleCreateSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message || "Invalid puzzle data.", 400);
    }
    const d = parsed.data;
    // Validate FEN and move sequence legality with chess.js
    try {
      const c = new Chess(d.fen);
      for (const u of d.movesUci) {
        const m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
        if (!m) throw new Error("Illegal move");
      }
    } catch {
      return jsonError("FEN or solution moves are not legal chess moves.", 400, "ILLEGAL_PUZZLE");
    }

    const id = `puz_${crypto.randomUUID().slice(0, 10)}`;
    const slug = `${d.titleEn.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 32)}-${Date.now().toString(36)}`;
    db.prepare(
      `INSERT INTO puzzles (id, slug, title_tr, title_en, fen, moves_uci_json, rating, theme, difficulty, explanation_tr, explanation_en)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      slug,
      d.titleTr,
      d.titleEn,
      d.fen,
      JSON.stringify(d.movesUci),
      d.rating,
      d.theme,
      d.difficulty,
      d.explanationTr,
      d.explanationEn
    );

    writeAuditLog({
      actorId: admin.id,
      action: "admin_create_puzzle",
      targetType: "puzzle",
      targetId: id,
    });

    return NextResponse.json({ ok: true, id, slug }, { status: 201 });
  }

  if (body.kind === "article") {
    const parsed = ArticleCreateSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message || "Invalid article data.", 400);
    }
    const d = parsed.data;
    const id = `art_${crypto.randomUUID().slice(0, 10)}`;
    db.prepare(
      `INSERT OR REPLACE INTO articles (
        id, slug, category, title_tr, title_en, excerpt_tr, excerpt_en, content_tr, content_en,
        seo_title_tr, seo_title_en, seo_desc_tr, seo_desc_en, published
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      d.slug,
      d.category,
      d.titleTr,
      d.titleEn,
      d.excerptTr,
      d.excerptEn,
      d.contentTr,
      d.contentEn,
      `${d.titleTr} | PUZZLY CHESS`,
      `${d.titleEn} | PUZZLY CHESS`,
      d.excerptTr,
      d.excerptEn,
      d.published ? 1 : 0
    );

    writeAuditLog({
      actorId: admin.id,
      action: "admin_upsert_article",
      targetType: "article",
      targetId: id,
      metadata: { slug: d.slug },
    });

    return NextResponse.json({ ok: true, id, slug: d.slug }, { status: 201 });
  }

  return jsonError("Unsupported content kind.", 400);
}

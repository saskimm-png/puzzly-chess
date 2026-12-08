import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db/sqlite";
import { ensureSeeded } from "@/lib/db/seed";
import { getCurrentUser } from "@/lib/services/auth-service";
import { addDailyActivityPoints, grantAchievement } from "@/lib/services/achievements";
import { jsonError } from "@/lib/http/api-helpers";

const ProgressSchema = z.object({
  currentStep: z.number().int().min(0).max(50),
  completed: z.boolean(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  ensureSeeded();
  const { slug } = await context.params;
  const body = await req.json().catch(() => null);
  const parsed = ProgressSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid progress payload.", 400, "VALIDATION_ERROR");
  }

  const db = getDb();
  const lesson = db
    .prepare("SELECT id, section FROM lessons WHERE slug = ?")
    .get(slug) as { id: string; section: string } | undefined;

  if (!lesson) {
    return jsonError("Lesson not found.", 404, "LESSON_NOT_FOUND");
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: true, saved: false });
  }

  const wasCompleted = Boolean(
    db
      .prepare("SELECT 1 FROM lesson_progress WHERE user_id = ? AND lesson_id = ? AND completed = 1")
      .get(user.id, lesson.id)
  );

  db.prepare(
    `INSERT INTO lesson_progress (user_id, lesson_id, completed, current_step, completed_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(user_id, lesson_id) DO UPDATE SET
       completed = MAX(lesson_progress.completed, excluded.completed),
       current_step = excluded.current_step,
       completed_at = COALESCE(lesson_progress.completed_at, excluded.completed_at)`
  ).run(
    user.id,
    lesson.id,
    parsed.data.completed ? 1 : 0,
    parsed.data.currentStep,
    parsed.data.completed ? new Date().toISOString() : null
  );

  if (parsed.data.completed && !wasCompleted) {
    addDailyActivityPoints(user.id, 12);
    const openingDone = (
      db
        .prepare(
          `SELECT COUNT(*) AS cnt FROM lesson_progress lp
           JOIN lessons l ON l.id = lp.lesson_id
           WHERE lp.user_id = ? AND lp.completed = 1 AND l.section = 'openings'`
        )
        .get(user.id) as { cnt: number }
    ).cnt;
    if (openingDone >= 3) {
      grantAchievement(user.id, "opening_explorer");
    }
  }

  return NextResponse.json({ ok: true, saved: true, completed: parsed.data.completed });
}

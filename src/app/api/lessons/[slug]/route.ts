import { NextResponse } from "next/server";
import { getDb } from "@/lib/db/sqlite";
import { ensureSeeded } from "@/lib/db/seed";
import { getCurrentUser } from "@/lib/services/auth-service";
import { jsonError } from "@/lib/http/api-helpers";

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  ensureSeeded();
  const { slug } = await context.params;
  const db = getDb();

  const row = db.prepare("SELECT * FROM lessons WHERE slug = ?").get(slug) as
    | {
        id: string;
        slug: string;
        section: string;
        order_index: number;
        difficulty: string;
        title_tr: string;
        title_en: string;
        summary_tr: string;
        summary_en: string;
        steps_json: string;
      }
    | undefined;

  if (!row) {
    return jsonError("Lesson not found.", 404, "LESSON_NOT_FOUND");
  }

  const user = await getCurrentUser();
  let completed = false;
  let currentStep = 0;

  if (user) {
    const prog = db
      .prepare("SELECT completed, current_step FROM lesson_progress WHERE user_id = ? AND lesson_id = ?")
      .get(user.id, row.id) as { completed: number; current_step: number } | undefined;
    if (prog) {
      completed = prog.completed === 1;
      currentStep = prog.current_step;
    }
  }

  return NextResponse.json({
    lesson: {
      id: row.id,
      slug: row.slug,
      section: row.section,
      orderIndex: row.order_index,
      difficulty: row.difficulty,
      titleTr: row.title_tr,
      titleEn: row.title_en,
      summaryTr: row.summary_tr,
      summaryEn: row.summary_en,
      steps: JSON.parse(row.steps_json),
      completed,
      currentStep,
    },
  });
}

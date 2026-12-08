import { NextResponse } from "next/server";
import { getDb } from "@/lib/db/sqlite";
import { ensureSeeded } from "@/lib/db/seed";
import { getCurrentUser } from "@/lib/services/auth-service";

export async function GET() {
  ensureSeeded();
  const user = await getCurrentUser();
  const db = getDb();

  const rows = db
    .prepare("SELECT * FROM lessons ORDER BY section ASC, order_index ASC")
    .all() as Array<{
    id: string;
    slug: string;
    section: "beginner" | "tactics" | "openings" | "endgames";
    order_index: number;
    difficulty: string;
    title_tr: string;
    title_en: string;
    summary_tr: string;
    summary_en: string;
    steps_json: string;
  }>;

  const progressMap = new Map<string, { completed: boolean; currentStep: number }>();
  if (user) {
    const pRows = db
      .prepare("SELECT lesson_id, completed, current_step FROM lesson_progress WHERE user_id = ?")
      .all(user.id) as Array<{ lesson_id: string; completed: number; current_step: number }>;
    for (const p of pRows) {
      progressMap.set(p.lesson_id, {
        completed: p.completed === 1,
        currentStep: p.current_step,
      });
    }
  }

  const lessons = rows.map((l) => {
    const steps = JSON.parse(l.steps_json) as unknown[];
    const prog = progressMap.get(l.id);
    return {
      id: l.id,
      slug: l.slug,
      section: l.section,
      orderIndex: l.order_index,
      difficulty: l.difficulty,
      titleTr: l.title_tr,
      titleEn: l.title_en,
      summaryTr: l.summary_tr,
      summaryEn: l.summary_en,
      stepCount: steps.length,
      completed: prog?.completed ?? false,
      currentStep: prog?.currentStep ?? 0,
    };
  });

  return NextResponse.json({ lessons });
}

"use client";

import React, { use, useEffect, useState } from "react";
import Link from "next/link";
import { Chess } from "chess.js";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Lightbulb,
  XCircle,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { ChessBoard } from "@/components/chess/ChessBoard";
import { playChessSound } from "@/components/chess/sound";
import type { LessonStep } from "@/lib/db/seed-lessons";

interface LessonData {
  id: string;
  slug: string;
  section: string;
  difficulty: string;
  titleTr: string;
  titleEn: string;
  summaryTr: string;
  summaryEn: string;
  steps: LessonStep[];
  completed: boolean;
  currentStep: number;
}

export default function LessonDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const { locale, t, user, pushToast } = useApp();
  const [lesson, setLesson] = useState<LessonData | null>(null);
  const [stepIdx, setStepIdx] = useState(0);
  const [boardFen, setBoardFen] = useState("");
  const [stepSolved, setStepSolved] = useState(false);
  const [wrongMsg, setWrongMsg] = useState(false);
  const [showHint, setShowHint] = useState(false);

  useEffect(() => {
    fetch(`/api/lessons/${encodeURIComponent(slug)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.lesson) {
          setLesson(d.lesson);
          const start = Math.min(d.lesson.currentStep || 0, d.lesson.steps.length - 1);
          setStepIdx(Math.max(0, start));
        }
      });
  }, [slug]);

  const step = lesson?.steps[stepIdx] ?? null;

  const stepId = step?.id ?? null;

  useEffect(() => {
    if (!step) return;
    setBoardFen(step.fen);
    setStepSolved(step.type === "explain");
    setWrongMsg(false);
    setShowHint(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepId]);

  const saveProgress = async (nextStep: number, completed: boolean) => {
    await fetch(`/api/lessons/${encodeURIComponent(slug)}/progress`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentStep: nextStep, completed }),
    });
  };

  const handleMove = async (move: { from: string; to: string; promotion?: string }) => {
    if (!step || step.type !== "move" || stepSolved) return;
    const chess = new Chess(boardFen || step.fen);
    const played = chess.move(move);
    if (!played) return;

    const uci = `${played.from}${played.to}${played.promotion || ""}`;
    const expected = step.expectedMovesUci ?? [];
    if (expected.length > 0 && !expected.includes(uci)) {
      playChessSound("error", user?.soundEnabled ?? true);
      setWrongMsg(true);
      return;
    }

    playChessSound("move", user?.soundEnabled ?? true);
    setBoardFen(chess.fen());
    setStepSolved(true);
    setWrongMsg(false);

    const isLast = lesson ? stepIdx === lesson.steps.length - 1 : false;
    await saveProgress(stepIdx, isLast);
    if (isLast && lesson) {
      setLesson({ ...lesson, completed: true });
      pushToast(
        locale === "tr" ? "Ders tamamlandı!" : "Lesson completed!",
        "success"
      );
    }
  };

  if (!lesson || !step) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center text-sm text-slate-400">
        {t.common.loading}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/learn"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent-300 hover:underline"
          >
            <ArrowLeft size={14} /> {t.academy.title}
          </Link>
          <h1 className="mt-1 font-display text-2xl font-bold text-white">
            {locale === "tr" ? lesson.titleTr : lesson.titleEn}
          </h1>
        </div>
        <span className="rounded-xl border border-white/10 bg-navy-850 px-3 py-1.5 font-mono text-xs text-slate-300">
          {t.academy.step} {stepIdx + 1} / {lesson.steps.length}
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="flex justify-center lg:col-span-7">
          <ChessBoard
            fen={boardFen || step.fen}
            interactive={step.type === "move" && !stepSolved}
            allowedColor={step.fen.split(" ")[1] === "b" ? "b" : "w"}
            highlightSquares={step.highlightSquares ?? []}
            boardTheme={(user?.boardTheme as "midnight") || "midnight"}
            pieceSet={(user?.pieceSet as "classic") || "classic"}
            onMove={(m) => void handleMove(m)}
          />
        </div>

        <div className="space-y-4 lg:col-span-5">
          <div className="panel-surface rounded-2xl p-6">
            <span className="rounded-md bg-accent-600/20 px-2 py-0.5 text-[11px] font-semibold uppercase text-accent-300">
              {step.type === "move" ? t.academy.tryMove : t.academy.step}
            </span>
            <h2 className="mt-2 font-display text-lg font-bold text-white">
              {locale === "tr" ? step.titleTr : step.titleEn}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-200">
              {locale === "tr" ? step.textTr : step.textEn}
            </p>

            {wrongMsg && (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-200">
                <XCircle size={15} /> {t.puzzles.wrongMove}
              </div>
            )}

            {step.type === "move" && stepSolved && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 p-3 text-xs font-semibold text-emerald-200">
                <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
                <span>
                  {locale === "tr" ? step.successTr : step.successEn}
                </span>
              </div>
            )}

            {showHint && (step.hintTr || step.hintEn) && (
              <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                {locale === "tr" ? step.hintTr : step.hintEn}
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4">
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={stepIdx === 0}
                  onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                  className="flex items-center gap-1 rounded-xl border border-white/15 bg-navy-850 px-3 py-2 text-xs font-semibold text-white disabled:opacity-40"
                >
                  <ChevronLeft size={14} /> {t.academy.prevStep}
                </button>
                {step.type === "move" && !stepSolved && (
                  <button
                    type="button"
                    onClick={() => setShowHint(true)}
                    className="flex items-center gap-1 rounded-xl border border-white/15 bg-navy-850 px-3 py-2 text-xs font-semibold text-amber-300"
                  >
                    <Lightbulb size={14} /> {t.puzzles.hint}
                  </button>
                )}
              </div>

              {stepIdx < lesson.steps.length - 1 ? (
                <button
                  type="button"
                  disabled={!stepSolved}
                  onClick={() => {
                    const next = stepIdx + 1;
                    setStepIdx(next);
                    void saveProgress(next, lesson.completed);
                  }}
                  className="flex items-center gap-1 rounded-xl bg-accent-600 px-4 py-2 text-xs font-bold text-white shadow-glow disabled:opacity-45"
                >
                  {t.academy.nextStep} <ChevronRight size={14} />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!stepSolved}
                  onClick={async () => {
                    await saveProgress(stepIdx, true);
                    setLesson({ ...lesson, completed: true });
                    pushToast(
                      locale === "tr" ? "Ders tamamlandı!" : "Lesson completed!",
                      "success"
                    );
                  }}
                  className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-45"
                >
                  <CheckCircle2 size={14} /> {t.academy.completeLesson}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

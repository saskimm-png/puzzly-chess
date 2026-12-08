"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, CheckCircle2, Crown, GraduationCap, Swords } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";

interface LessonCard {
  id: string;
  slug: string;
  section: "beginner" | "tactics" | "openings" | "endgames";
  orderIndex: number;
  difficulty: string;
  titleTr: string;
  titleEn: string;
  summaryTr: string;
  summaryEn: string;
  stepCount: number;
  completed: boolean;
}

export default function AcademyPage() {
  const { locale, t } = useApp();
  const [lessons, setLessons] = useState<LessonCard[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/lessons", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setLessons(d.lessons ?? []))
      .finally(() => setLoading(false));
  }, []);

  const sections: Array<{
    key: LessonCard["section"];
    title: string;
    icon: typeof BookOpen;
  }> = [
    { key: "beginner", title: t.academy.sections.beginner, icon: GraduationCap },
    { key: "tactics", title: t.academy.sections.tactics, icon: Swords },
    { key: "openings", title: t.academy.sections.openings, icon: BookOpen },
    { key: "endgames", title: t.academy.sections.endgames, icon: Crown },
  ];

  const completedCount = lessons.filter((l) => l.completed).length;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
            {t.academy.title}
          </h1>
          <p className="mt-1 text-xs text-slate-400">{t.academy.subtitle}</p>
        </div>
        {lessons.length > 0 && (
          <div className="rounded-2xl border border-white/10 bg-navy-850 px-4 py-2.5 text-xs">
            <span className="text-slate-400">
              {locale === "tr" ? "İlerleme" : "Progress"}:{" "}
            </span>
            <strong className="font-mono text-accent-300">
              {completedCount} / {lessons.length}
            </strong>
          </div>
        )}
      </div>

      {loading ? (
        <div className="panel-surface rounded-2xl p-10 text-center text-sm text-slate-400">
          {t.common.loading}
        </div>
      ) : (
        <div className="space-y-10">
          {sections.map((sec) => {
            const Icon = sec.icon;
            const items = lessons.filter((l) => l.section === sec.key);
            return (
              <section key={sec.key}>
                <div className="mb-4 flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-600/20 text-accent-300 ring-1 ring-accent-500/30">
                    <Icon size={18} />
                  </div>
                  <h2 className="font-display text-xl font-bold text-white">{sec.title}</h2>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {items.map((les) => (
                    <Link
                      key={les.id}
                      href={`/learn/${les.slug}`}
                      className="panel-surface group flex flex-col justify-between rounded-2xl p-5 transition hover:-translate-y-0.5 hover:border-accent-500/45"
                    >
                      <div>
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="rounded-md bg-white/5 px-2 py-0.5 font-mono uppercase text-slate-300">
                            {les.difficulty}
                          </span>
                          {les.completed ? (
                            <span className="flex items-center gap-1 font-semibold text-emerald-400">
                              <CheckCircle2 size={13} /> {t.academy.completed}
                            </span>
                          ) : (
                            <span className="text-slate-500">
                              {les.stepCount} {t.academy.step}
                            </span>
                          )}
                        </div>
                        <h3 className="mt-3 font-display text-base font-bold text-white group-hover:text-accent-300">
                          {locale === "tr" ? les.titleTr : les.titleEn}
                        </h3>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                          {locale === "tr" ? les.summaryTr : les.summaryEn}
                        </p>
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 text-xs font-semibold text-accent-300">
                        <span>{les.completed ? t.academy.continueLesson : t.academy.startLesson}</span>
                        <ArrowRight size={14} />
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

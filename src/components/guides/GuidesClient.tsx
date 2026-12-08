"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, BookOpen } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";

export interface ArticleSummaryRow {
  id: string;
  slug: string;
  category: string;
  title_tr: string;
  title_en: string;
  excerpt_tr: string;
  excerpt_en: string;
}

export function GuidesClient({ articles }: { articles: ArticleSummaryRow[] }) {
  const { locale, t } = useApp();

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-8">
        <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
          {t.nav.guides}
        </h1>
        <p className="mt-1 text-xs text-slate-400">
          {locale === "tr"
            ? "Satranç kuralları, açılış prensipleri, taktik kalıplar ve oyunsonu stratejileri üzerine kapsamlı rehberler."
            : "Genuine educational chess guides covering official rules, openings, tactical patterns, and endgame mastery."}
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {articles.map((a) => (
          <Link
            key={a.id}
            href={`/guides/${a.slug}`}
            className="panel-surface group flex flex-col justify-between rounded-2xl p-6 transition hover:-translate-y-0.5 hover:border-accent-500/45"
          >
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-md bg-accent-600/20 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-accent-300">
                <BookOpen size={12} /> {a.category}
              </span>
              <h2 className="mt-3 font-display text-lg font-bold text-white group-hover:text-accent-300">
                {locale === "tr" ? a.title_tr : a.title_en}
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                {locale === "tr" ? a.excerpt_tr : a.excerpt_en}
              </p>
            </div>
            <div className="mt-4 flex items-center gap-1.5 border-t border-white/10 pt-3 text-xs font-semibold text-accent-300">
              <span>{locale === "tr" ? "Rehberi Oku" : "Read Guide"}</span>
              <ArrowRight size={14} />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

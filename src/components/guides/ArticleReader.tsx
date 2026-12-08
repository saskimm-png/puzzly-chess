"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";

export interface ArticleRow {
  id: string;
  slug: string;
  category: string;
  title_tr: string;
  title_en: string;
  excerpt_tr: string;
  excerpt_en: string;
  content_tr: string;
  content_en: string;
  updated_at: string;
}

function renderSimpleMarkdown(text: string) {
  const lines = text.split("\n");
  return lines.map((line, i) => {
    const trimmed = line.trim();
    if (!trimmed) return <div key={i} className="h-3" />;
    if (trimmed.startsWith("## ")) {
      return (
        <h2 key={i} className="mt-6 font-display text-xl font-bold text-white">
          {trimmed.slice(3)}
        </h2>
      );
    }
    if (trimmed.startsWith("### ")) {
      return (
        <h3 key={i} className="mt-4 font-display text-base font-bold text-accent-300">
          {trimmed.slice(4)}
        </h3>
      );
    }
    if (trimmed.startsWith("- ") || /^\d+\.\s/.test(trimmed)) {
      const content = trimmed.replace(/^(-|\d+\.)\s+/, "");
      return (
        <li key={i} className="ml-5 list-disc text-sm leading-relaxed text-slate-300">
          <InlineRichText text={content} />
        </li>
      );
    }
    return (
      <p key={i} className="text-sm leading-relaxed text-slate-300">
        <InlineRichText text={trimmed} />
      </p>
    );
  });
}

function InlineRichText({ text }: { text: string }) {
  // Handle **bold** and [label](/path) safely without dangerouslySetInnerHTML
  const parts = text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g);
  return (
    <>
      {parts.map((part, idx) => {
        if (part.startsWith("**") && part.endsWith("**")) {
          return (
            <strong key={idx} className="font-semibold text-white">
              {part.slice(2, -2)}
            </strong>
          );
        }
        const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
        if (linkMatch) {
          return (
            <Link key={idx} href={linkMatch[2]} className="font-semibold text-accent-300 hover:underline">
              {linkMatch[1]}
            </Link>
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </>
  );
}

export function ArticleReader({ article }: { article: ArticleRow }) {
  const { locale, t } = useApp();
  const title = locale === "tr" ? article.title_tr : article.title_en;
  const excerpt = locale === "tr" ? article.excerpt_tr : article.excerpt_en;
  const content = locale === "tr" ? article.content_tr : article.content_en;

  return (
    <article className="mx-auto max-w-4xl px-4 py-8">
      <Link
        href="/guides"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent-300 hover:underline"
      >
        <ArrowLeft size={14} /> {t.nav.guides}
      </Link>

      <div className="panel-surface mt-4 rounded-3xl p-6 sm:p-10">
        <span className="rounded-md bg-accent-600/20 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-accent-300">
          {article.category}
        </span>
        <h1 className="mt-3 font-display text-2xl font-extrabold text-white sm:text-4xl">
          {title}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-300">{excerpt}</p>

        <div className="mt-8 space-y-2 border-t border-white/10 pt-6">
          {renderSimpleMarkdown(content)}
        </div>

        <div className="mt-10 flex flex-wrap gap-3 border-t border-white/10 pt-6">
          <Link
            href="/learn"
            className="rounded-xl bg-accent-600 px-5 py-2.5 text-xs font-bold text-white shadow-glow"
          >
            {t.academy.title}
          </Link>
          <Link
            href="/puzzles"
            className="rounded-xl border border-white/15 bg-navy-850 px-5 py-2.5 text-xs font-semibold text-white"
          >
            {t.puzzles.title}
          </Link>
          <Link
            href="/play/computer"
            className="rounded-xl border border-white/15 bg-navy-850 px-5 py-2.5 text-xs font-semibold text-white"
          >
            {t.nav.computer}
          </Link>
        </div>
      </div>
    </article>
  );
}

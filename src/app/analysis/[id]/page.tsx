"use client";

import React, { use, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Chess } from "chess.js";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Compass,
  Loader2,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { ChessBoard } from "@/components/chess/ChessBoard";
import { EvalGraph } from "@/components/chess/RatingChart";
import type { AnalyzedPly } from "@/lib/engine/analysis";

interface AnalysisPayload {
  id: string;
  gameId: string;
  whiteAccuracy: number;
  blackAccuracy: number;
  summaryTr: string;
  summaryEn: string;
  plies: AnalyzedPly[];
  engineVersion: string;
  aiProvider: string;
}

const BADGE_STYLE: Record<string, string> = {
  best: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
  good: "bg-sky-500/20 text-sky-300 border-sky-500/40",
  inaccuracy: "bg-amber-500/20 text-amber-300 border-amber-500/40",
  mistake: "bg-orange-500/20 text-orange-300 border-orange-500/40",
  blunder: "bg-rose-500/25 text-rose-300 border-rose-500/50",
  missed_mate: "bg-fuchsia-500/25 text-fuchsia-300 border-fuchsia-500/50",
};

export default function AnalysisPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { locale, t, pushToast } = useApp();
  const [analysis, setAnalysis] = useState<AnalysisPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [selectedPlyIdx, setSelectedPlyIdx] = useState(0);
  const [exploreFen, setExploreFen] = useState<string | null>(null);

  const fetchAnalysis = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/games/${id}/analyze`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setAnalysis(data.analysis ?? null);
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void fetchAnalysis();
  }, [fetchAnalysis]);

  const runDeepAnalysis = async () => {
    setRunning(true);
    try {
      const res = await fetch(`/api/games/${id}/analyze`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        pushToast(data.error || t.common.error, "error");
        return;
      }
      setAnalysis(data.analysis);
    } catch {
      pushToast(t.common.error, "error");
    } finally {
      setRunning(false);
    }
  };

  const activePly = analysis?.plies[selectedPlyIdx] ?? null;

  const evalBarPercent = useMemo(() => {
    if (!activePly) return 50;
    const clamped = Math.max(-800, Math.min(800, activePly.evalAfterCp));
    return 50 + (clamped / 800) * 48;
  }, [activePly]);

  const criticalMoments = useMemo(
    () =>
      (analysis?.plies ?? []).filter(
        (p) =>
          p.classification === "inaccuracy" ||
          p.classification === "mistake" ||
          p.classification === "blunder" ||
          p.classification === "missed_mate"
      ),
    [analysis]
  );

  const handleExploreLine = (ply: AnalyzedPly, plyIndex: number) => {
    setSelectedPlyIdx(plyIndex);
    try {
      const c = new Chess(ply.fenBefore);
      if (ply.bestUci && ply.bestUci.length >= 4) {
        c.move({
          from: ply.bestUci.slice(0, 2),
          to: ply.bestUci.slice(2, 4),
          promotion: ply.bestUci[4],
        });
      }
      setExploreFen(c.fen());
    } catch {
      setExploreFen(ply.fenBefore);
    }
  };

  const handleExploreMove = (move: { from: string; to: string; promotion?: string }) => {
    if (!exploreFen) return;
    try {
      const c = new Chess(exploreFen);
      const m = c.move(move);
      if (m) setExploreFen(c.fen());
    } catch {
      // ignore
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href={`/game/${id}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent-300 hover:underline"
          >
            <ArrowLeft size={14} /> {t.common.back}
          </Link>
          <h1 className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">
            {t.analysis.title}
          </h1>
          <p className="text-xs text-slate-400">{t.analysis.subtitle}</p>
        </div>

        {!analysis && !loading && (
          <button
            type="button"
            disabled={running}
            onClick={() => void runDeepAnalysis()}
            data-testid="run-analysis-btn"
            className="flex items-center gap-2 rounded-2xl bg-accent-600 px-5 py-3 text-sm font-bold text-white shadow-glow hover:bg-accent-500 disabled:opacity-60"
          >
            {running ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
            {running ? t.analysis.analyzing : t.analysis.runAnalysis}
          </button>
        )}
      </div>

      {loading ? (
        <div className="panel-surface rounded-3xl p-12 text-center text-sm text-slate-400">
          <Loader2 size={24} className="mx-auto mb-2 animate-spin text-accent-400" />
          {t.common.loading}
        </div>
      ) : !analysis ? (
        <div className="panel-surface rounded-3xl p-10 text-center">
          <Sparkles size={32} className="mx-auto text-accent-300" />
          <h2 className="mt-3 font-display text-lg font-bold text-white">
            {locale === "tr"
              ? "Stockfish 17 ile Maç İncelemesi Hazır"
              : "Ready for Stockfish 17 Game Review"}
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-slate-400">
            {locale === "tr"
              ? "Her hamleyi motorla değerlendirip hataları, kaçırılan matları, doğruluk oranını ve önerilen varyantları görelim."
              : "Evaluate every ply to uncover blunders, missed mates, accuracy percentages, and interactive engine lines."}
          </p>
          <button
            type="button"
            disabled={running}
            onClick={() => void runDeepAnalysis()}
            className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-accent-600 px-6 py-3 text-sm font-bold text-white shadow-glow"
          >
            {running ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
            {running ? t.analysis.analyzing : t.analysis.runAnalysis}
          </button>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Board + Eval Bar */}
          <div className="flex flex-col items-center lg:col-span-6">
            <div className="flex w-full max-w-[560px] items-stretch gap-3">
              {/* Vertical Eval Bar */}
              <div className="flex w-7 shrink-0 flex-col overflow-hidden rounded-xl border border-white/15 bg-navy-950">
                <div
                  className="bg-slate-900 transition-all duration-300"
                  style={{ height: `${100 - evalBarPercent}%` }}
                />
                <div
                  className="bg-slate-100 transition-all duration-300"
                  style={{ height: `${evalBarPercent}%` }}
                />
              </div>

              <div className="flex-1">
                <ChessBoard
                  fen={
                    exploreFen ??
                    activePly?.fenAfter ??
                    "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"
                  }
                  interactive={Boolean(exploreFen)}
                  allowedColor="both"
                  lastMove={
                    !exploreFen && activePly
                      ? {
                          from: activePly.playedUci.slice(0, 2),
                          to: activePly.playedUci.slice(2, 4),
                        }
                      : null
                  }
                  arrow={
                    !exploreFen && activePly && activePly.bestUci.length >= 4 && activePly.bestUci !== activePly.playedUci
                      ? {
                          from: activePly.bestUci.slice(0, 2),
                          to: activePly.bestUci.slice(2, 4),
                          color: "#34d399",
                        }
                      : null
                  }
                  onMove={handleExploreMove}
                  sizeClassName="w-full"
                />
              </div>
            </div>

            {/* Step Controls */}
            <div className="mt-3 flex w-full max-w-[560px] items-center justify-between gap-2">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setExploreFen(null);
                    setSelectedPlyIdx((i) => Math.max(0, i - 1));
                  }}
                  className="rounded-xl border border-white/15 bg-navy-850 px-3 py-2 text-xs font-semibold text-white"
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setExploreFen(null);
                    setSelectedPlyIdx((i) => Math.min(analysis.plies.length - 1, i + 1));
                  }}
                  className="rounded-xl border border-white/15 bg-navy-850 px-3 py-2 text-xs font-semibold text-white"
                >
                  <ChevronRight size={16} />
                </button>
              </div>

              {exploreFen ? (
                <button
                  type="button"
                  onClick={() => setExploreFen(null)}
                  className="flex items-center gap-1.5 rounded-xl bg-amber-500/20 px-3.5 py-2 text-xs font-semibold text-amber-200 ring-1 ring-amber-500/40"
                >
                  <RotateCcw size={14} /> {t.analysis.exitExplore}
                </button>
              ) : (
                activePly && (
                  <button
                    type="button"
                    onClick={() => handleExploreLine(activePly, selectedPlyIdx)}
                    className="flex items-center gap-1.5 rounded-xl border border-accent-500/40 bg-accent-600/20 px-3.5 py-2 text-xs font-semibold text-accent-200"
                  >
                    <Compass size={14} /> {t.analysis.exploreLine}
                  </button>
                )
              )}
            </div>
          </div>

          {/* Right Analysis Insights */}
          <div className="space-y-4 lg:col-span-6">
            {/* Accuracy & Summary */}
            <div className="panel-surface rounded-2xl p-5">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-white/10 bg-navy-950/70 p-3.5">
                  <p className="text-[11px] font-semibold uppercase text-slate-400">
                    {t.analysis.whiteAccuracy}
                  </p>
                  <p className="mt-1 font-mono text-2xl font-bold text-white">
                    {analysis.whiteAccuracy}%
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-navy-950/70 p-3.5">
                  <p className="text-[11px] font-semibold uppercase text-slate-400">
                    {t.analysis.blackAccuracy}
                  </p>
                  <p className="mt-1 font-mono text-2xl font-bold text-white">
                    {analysis.blackAccuracy}%
                  </p>
                </div>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-slate-200">
                {locale === "tr" ? analysis.summaryTr : analysis.summaryEn}
              </p>
              <p className="mt-1.5 text-[11px] text-slate-500">
                {analysis.engineVersion} · {analysis.aiProvider}
              </p>
            </div>

            {/* Evaluation Graph */}
            <div className="panel-surface rounded-2xl p-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
                {t.analysis.evalGraph}
              </p>
              <EvalGraph
                plies={analysis.plies}
                activePly={activePly?.ply ?? 1}
                onSelectPly={(ply) => {
                  setExploreFen(null);
                  const idx = analysis.plies.findIndex((p) => p.ply === ply);
                  if (idx >= 0) setSelectedPlyIdx(idx);
                }}
              />
            </div>

            {/* Active Ply Explanation */}
            {activePly && (
              <div className="panel-surface rounded-2xl p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-white">
                      {activePly.moveNumber}
                      {activePly.color === "w" ? "." : "..."} {activePly.playedSan}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                        BADGE_STYLE[activePly.classification] || BADGE_STYLE.good
                      }`}
                    >
                      {t.analysis.classifications[activePly.classification]}
                    </span>
                  </div>
                  <span className="font-mono text-xs font-bold text-accent-300">
                    {activePly.evalAfterLabel}
                  </span>
                </div>

                <p className="mt-2.5 text-xs leading-relaxed text-slate-200">
                  {locale === "tr" ? activePly.explanationTr : activePly.explanationEn}
                </p>

                <div className="mt-3 flex flex-wrap gap-4 border-t border-white/10 pt-2.5 text-[11px] text-slate-400">
                  <span>
                    {t.analysis.bestMove}:{" "}
                    <strong className="font-mono text-emerald-300">{activePly.bestSan}</strong>
                  </span>
                  {activePly.pvSan.length > 0 && (
                    <span className="font-mono">PV: {activePly.pvSan.join(" ")}</span>
                  )}
                </div>
              </div>
            )}

            {/* Critical Moments List */}
            <div className="panel-surface rounded-2xl p-4">
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
                {t.analysis.criticalMoments} ({criticalMoments.length})
              </h2>
              <div className="max-h-56 space-y-2 overflow-y-auto">
                {criticalMoments.length === 0 ? (
                  <p className="py-3 text-xs text-slate-400">
                    {locale === "tr"
                      ? "Bu maçta ciddi hata tespit edilmedi."
                      : "No major mistakes or blunders detected in this match."}
                  </p>
                ) : (
                  criticalMoments.map((p) => {
                    const idx = analysis.plies.findIndex((x) => x.ply === p.ply);
                    return (
                      <div
                        key={p.ply}
                        className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-navy-950/60 p-2.5 text-xs"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setExploreFen(null);
                            setSelectedPlyIdx(idx);
                          }}
                          className="min-w-0 flex-1 text-left"
                        >
                          <span className="font-mono font-bold text-white">
                            {p.moveNumber}
                            {p.color === "w" ? "." : "..."} {p.playedSan}
                          </span>{" "}
                          <span className="text-slate-400">→ {p.bestSan}</span>
                          <p className="mt-0.5 truncate text-[11px] text-slate-400">
                            {locale === "tr" ? p.explanationTr : p.explanationEn}
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExploreLine(p, idx)}
                          className="shrink-0 rounded-lg border border-accent-500/30 bg-accent-600/15 px-2.5 py-1 text-[11px] font-semibold text-accent-200"
                        >
                          {locale === "tr" ? "İncele" : "Explore"}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

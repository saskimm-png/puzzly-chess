"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Download, Eye, History, Sparkles } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";

export default function HistoryPage() {
  const { locale, t, user } = useApp();
  const [games, setGames] = useState<Array<Record<string, unknown>>>([]);
  const [category, setCategory] = useState("all");
  const [resultFilter, setResultFilter] = useState("all");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const params = new URLSearchParams({ category, result: resultFilter });
    const res = await fetch(`/api/games?${params.toString()}`, { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setGames(d.games ?? []);
    }
    setLoading(false);
  }, [category, resultFilter, user]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 text-center">
        <div className="panel-surface rounded-3xl p-8">
          <h1 className="font-display text-xl font-bold text-white">{t.auth.authRequiredTitle}</h1>
          <p className="mt-2 text-xs text-slate-400">{t.auth.authRequiredDesc}</p>
          <Link
            href="/login"
            className="mt-5 inline-block rounded-xl bg-accent-600 px-5 py-2.5 text-xs font-bold text-white"
          >
            {t.nav.login}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 font-display text-2xl font-bold text-white sm:text-3xl">
            <History size={24} className="text-accent-300" /> {t.nav.history}
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            {locale === "tr"
              ? "Tamamlanan tüm maçlarını filtrele, tekrar oynat, PGN indir ve AI ile analiz et."
              : "Filter completed matches, replay moves, export PGN, or launch AI review."}
          </p>
        </div>

        <div className="flex gap-2">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-xl border border-white/10 bg-navy-850 px-3 py-2 text-xs font-semibold text-white"
          >
            <option value="all">{locale === "tr" ? "Tüm Tempolar" : "All Controls"}</option>
            <option value="bullet">Bullet</option>
            <option value="blitz">Blitz</option>
            <option value="rapid">Rapid</option>
            <option value="custom">Custom</option>
          </select>

          <select
            value={resultFilter}
            onChange={(e) => setResultFilter(e.target.value)}
            className="rounded-xl border border-white/10 bg-navy-850 px-3 py-2 text-xs font-semibold text-white"
          >
            <option value="all">{locale === "tr" ? "Tüm Sonuçlar" : "All Results"}</option>
            <option value="win">{locale === "tr" ? "Galibiyet" : "Wins"}</option>
            <option value="draw">{locale === "tr" ? "Beraberlik" : "Draws"}</option>
            <option value="loss">{locale === "tr" ? "Mağlubiyet" : "Losses"}</option>
          </select>
        </div>
      </div>

      <div className="panel-surface rounded-2xl p-4 sm:p-6">
        {loading ? (
          <p className="py-10 text-center text-sm text-slate-400">{t.common.loading}</p>
        ) : games.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-400">{t.common.empty}</p>
        ) : (
          <div className="space-y-2.5">
            {games.map((g) => {
              const userIsWhite = g.white_id === user.id;
              const oppName = userIsWhite ? String(g.black_name) : String(g.white_name);
              const myColor = userIsWhite ? "w" : "b";
              const won = g.winner_color === myColor;
              const draw = g.winner_color === "draw";
              return (
                <div
                  key={String(g.id)}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-navy-950/60 px-4 py-3 text-xs"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`rounded-lg px-2.5 py-1 font-mono text-[11px] font-bold ${
                        won
                          ? "bg-emerald-500/20 text-emerald-300"
                          : draw
                            ? "bg-slate-600/30 text-slate-300"
                            : "bg-rose-500/20 text-rose-300"
                      }`}
                    >
                      {won ? "WIN" : draw ? "DRAW" : "LOSS"}
                    </span>
                    <div>
                      <p className="font-semibold text-white">
                        vs {oppName}{" "}
                        <span className="font-mono text-slate-400">({String(g.result)})</span>
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {String(g.time_control_label)} · {String(g.mode)} ·{" "}
                        {String(g.move_count)} {locale === "tr" ? "hamle" : "plies"} ·{" "}
                        {String(g.started_at).slice(0, 10)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Link
                      href={`/game/${String(g.id)}`}
                      className="flex items-center gap-1 rounded-lg border border-white/15 bg-navy-850 px-3 py-1.5 font-semibold text-white hover:border-accent-400"
                    >
                      <Eye size={13} /> {locale === "tr" ? "Tekrar İzle" : "Replay"}
                    </Link>
                    <Link
                      href={`/analysis/${String(g.id)}`}
                      className="flex items-center gap-1 rounded-lg bg-accent-600 px-3 py-1.5 font-semibold text-white"
                    >
                      <Sparkles size={13} /> {locale === "tr" ? "AI Analiz" : "AI Review"}
                    </Link>
                    <a
                      href={`/api/games/${String(g.id)}/pgn`}
                      className="flex items-center gap-1 rounded-lg border border-white/15 bg-navy-850 px-3 py-1.5 font-semibold text-slate-200"
                    >
                      <Download size={13} /> PGN
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

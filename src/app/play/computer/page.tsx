"use client";

import React, { useState } from "react";
import { Cpu, Play, RotateCcw } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { BOT_LEVELS } from "@/lib/chess/bot-levels";
import { TIME_CONTROL_PRESETS } from "@/lib/chess/time-controls";
import { GameArena } from "@/components/chess/GameArena";
import type { PublicGameState } from "@/lib/services/game-manager";

export default function PlayComputerPage() {
  const { locale, t, pushToast } = useApp();
  const [level, setLevel] = useState(4);
  const [color, setColor] = useState<"w" | "b" | "random">("w");
  const [timeControl, setTimeControl] = useState("10+0");
  const [loading, setLoading] = useState(false);
  const [activeGame, setActiveGame] = useState<PublicGameState | null>(null);
  const [guestToken, setGuestToken] = useState<string | null>(null);

  const startAiGame = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/games/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ level, color, timeControl }),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast(data.error || t.common.error, "error");
        return;
      }
      setActiveGame(data.game);
      setGuestToken(data.guestToken ?? null);
    } catch {
      pushToast(t.common.error, "error");
    } finally {
      setLoading(false);
    }
  };

  if (activeGame) {
    return (
      <div>
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 pt-4">
          <button
            type="button"
            onClick={() => setActiveGame(null)}
            className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-navy-850 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white"
          >
            <RotateCcw size={14} /> {locale === "tr" ? "Motor Ayarlarına Dön" : "Change Engine Setup"}
          </button>
        </div>
        <GameArena
          initialGame={activeGame}
          guestToken={guestToken}
          onRestartAi={() => void startAiGame()}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="panel-surface rounded-3xl p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent-600/20 text-accent-300 ring-1 ring-accent-500/40">
            <Cpu size={22} />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-white">{t.play.vsComputer}</h1>
            <p className="text-xs text-slate-400">
              {locale === "tr"
                ? "Gerçek Stockfish 17 satranç motoru • Üyeliksiz hemen oynayabilir veya giriş yapıp geçmişinizi kaydedebilirsiniz."
                : "Powered by real Stockfish 17 • Play immediately as a guest or sign in to save match history."}
            </p>
          </div>
        </div>

        {/* 8 Difficulty Levels */}
        <div className="mt-7">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            {t.play.difficulty} (1–8)
          </h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {BOT_LEVELS.map((bot) => {
              const selected = level === bot.level;
              return (
                <button
                  key={bot.level}
                  type="button"
                  data-testid={`bot-level-${bot.level}`}
                  onClick={() => setLevel(bot.level)}
                  className={`rounded-2xl border p-3.5 text-left transition ${
                    selected
                      ? "border-accent-400 bg-accent-600/20 shadow-glow"
                      : "border-white/10 bg-navy-900/70 hover:border-white/25"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-accent-300">Lv.{bot.level}</span>
                    <span className="font-mono text-[11px] text-slate-400">
                      {bot.approxStrengthLabel}
                    </span>
                  </div>
                  <p className="mt-1 font-display text-sm font-bold text-white">
                    {locale === "tr" ? bot.nameTr : bot.nameEn}
                  </p>
                  <p className="mt-1 text-[11px] leading-snug text-slate-400">
                    {locale === "tr" ? bot.descTr : bot.descEn}
                  </p>
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-[11px] text-slate-500">
            {locale === "tr"
              ? "Not: Yaklaşık güç aralıkları Stockfish UCI_LimitStrength ve Skill Level parametrelerine dayalı tahminidir; birebir insan ELO garantisi vermez."
              : "Note: Approximate strength labels reflect Stockfish UCI_LimitStrength and Skill Level settings rather than exact human tournament ratings."}
          </p>
        </div>

        {/* Color & Time Control */}
        <div className="mt-7 grid gap-6 md:grid-cols-2">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              {t.play.color}
            </h2>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {(["w", "random", "b"] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`rounded-xl border py-2.5 text-xs font-semibold transition ${
                    color === c
                      ? "border-accent-400 bg-accent-600/25 text-white"
                      : "border-white/10 bg-navy-900/70 text-slate-300 hover:border-white/25"
                  }`}
                >
                  {c === "w" ? t.play.white : c === "b" ? t.play.black : t.play.random}
                </button>
              ))}
            </div>
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              {t.play.timeControl}
            </h2>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setTimeControl("untimed")}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  timeControl === "untimed"
                    ? "border-accent-400 bg-accent-600/25 text-white"
                    : "border-white/10 bg-navy-900/70 text-slate-300"
                }`}
              >
                {locale === "tr" ? "Süresiz" : "Untimed"}
              </button>
              {TIME_CONTROL_PRESETS.map((tc) => (
                <button
                  key={tc.id}
                  type="button"
                  onClick={() => setTimeControl(tc.label)}
                  className={`rounded-xl border px-3 py-2 font-mono text-xs font-semibold transition ${
                    timeControl === tc.label
                      ? "border-accent-400 bg-accent-600/25 text-white"
                      : "border-white/10 bg-navy-900/70 text-slate-300"
                  }`}
                >
                  {tc.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => void startAiGame()}
          data-testid="start-ai-game"
          className="mt-8 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-accent-600 to-accent-700 py-4 text-sm font-bold text-white shadow-glow transition hover:from-accent-500 hover:to-accent-600 disabled:opacity-60"
        >
          <Play size={18} />
          {loading ? t.common.loading : t.play.startGame}
        </button>
      </div>
    </div>
  );
}

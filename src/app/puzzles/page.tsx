"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Chess } from "chess.js";
import { CheckCircle2, Flame, Lightbulb, Puzzle, RefreshCw, XCircle } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { ChessBoard } from "@/components/chess/ChessBoard";
import { playChessSound } from "@/components/chess/sound";

interface PuzzleItem {
  id: string;
  slug: string;
  titleTr: string;
  titleEn: string;
  fen: string;
  movesUci: string[];
  rating: number;
  theme: string;
  difficulty: string;
  explanationTr: string;
  explanationEn: string;
  isDaily: boolean;
  solved: boolean;
}

function PuzzlesInner() {
  const searchParams = useSearchParams();
  const initialId = searchParams.get("id");
  const { locale, t, user } = useApp();

  const [puzzles, setPuzzles] = useState<PuzzleItem[]>([]);
  const [userStats, setUserStats] = useState<{
    puzzleRating: number;
    dailyStreak: number;
    solvedCount: number;
  } | null>(null);
  const [theme, setTheme] = useState("all");
  const [difficulty, setDifficulty] = useState("all");
  const [activeIndex, setActiveIndex] = useState(0);

  // Board state for active puzzle
  const [boardFen, setBoardFen] = useState("");
  const [stepIdx, setStepIdx] = useState(0);
  const [status, setStatus] = useState<"playing" | "wrong" | "solved">("playing");
  const [attemptsCount, setAttemptsCount] = useState(1);
  const [hintSquare, setHintSquare] = useState<string | null>(null);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [startedAt, setStartedAt] = useState(Date.now());

  const initBoardForPuzzle = useCallback((p: PuzzleItem | null) => {
    if (!p) return;
    setBoardFen(p.fen);
    setStepIdx(0);
    setStatus("playing");
    setAttemptsCount(1);
    setHintSquare(null);
    setLastMove(null);
    setStartedAt(Date.now());
  }, []);

  const loadPuzzles = useCallback(async () => {
    const params = new URLSearchParams();
    if (theme !== "all") params.set("theme", theme);
    if (difficulty !== "all") params.set("difficulty", difficulty);
    const res = await fetch(`/api/puzzles?${params.toString()}`, { cache: "no-store" });
    if (!res.ok) return;
    const data = await res.json();
    const list: PuzzleItem[] = data.puzzles ?? [];
    setPuzzles(list);
    setUserStats(data.userStats ?? null);

    let idx = 0;
    if (initialId) {
      const found = list.findIndex((p) => p.id === initialId);
      if (found >= 0) idx = found;
    } else {
      const dailyIdx = list.findIndex((p) => p.isDaily);
      if (dailyIdx >= 0) idx = dailyIdx;
    }
    setActiveIndex(idx);
    initBoardForPuzzle(list[idx] ?? null);
  }, [difficulty, initialId, initBoardForPuzzle, theme]);

  useEffect(() => {
    void loadPuzzles();
  }, [loadPuzzles]);

  const activePuzzle = puzzles[activeIndex] ?? null;

  const activePuzzleId = activePuzzle?.id ?? null;

  useEffect(() => {
    if (!activePuzzleId) return;
    const found = puzzles.find((p) => p.id === activePuzzleId) ?? null;
    initBoardForPuzzle(found);
    // Only reset board when switching to a different puzzle ID
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePuzzleId]);

  const playerColor = useMemo<"w" | "b">(() => {
    if (!activePuzzle) return "w";
    return activePuzzle.fen.split(" ")[1] === "b" ? "b" : "w";
  }, [activePuzzle]);

  const submitAttemptResult = async (puzzleId: string, solved: boolean, tries: number) => {
    const res = await fetch(`/api/puzzles/${puzzleId}/attempt`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        solved,
        attemptsCount: tries,
        solveMs: Date.now() - startedAt,
      }),
    });
    if (res.ok) {
      const d = await res.json();
      if (d.saved && typeof d.ratingAfter === "number") {
        setUserStats((prev) =>
          prev
            ? {
                ...prev,
                puzzleRating: d.ratingAfter,
                solvedCount: solved ? prev.solvedCount + 1 : prev.solvedCount,
              }
            : null
        );
      }
    }
  };

  const handlePuzzleMove = async (move: { from: string; to: string; promotion?: string }) => {
    if (!activePuzzle || status === "solved") return;
    const expected = activePuzzle.movesUci[stepIdx];
    if (!expected) return;

    const chess = new Chess(boardFen || activePuzzle.fen);
    const played = chess.move(move);
    if (!played) return;

    const playedUci = `${played.from}${played.to}${played.promotion || ""}`;
    if (playedUci !== expected) {
      playChessSound("error", user?.soundEnabled ?? true);
      setStatus("wrong");
      setAttemptsCount((c) => c + 1);
      return;
    }

    playChessSound(chess.inCheck() ? "check" : "move", user?.soundEnabled ?? true);
    setHintSquare(null);
    setLastMove({ from: played.from, to: played.to });

    const nextStep = stepIdx + 1;
    if (nextStep >= activePuzzle.movesUci.length) {
      setBoardFen(chess.fen());
      setStepIdx(nextStep);
      setStatus("solved");
      playChessSound("gameover", user?.soundEnabled ?? true);
      await submitAttemptResult(activePuzzle.id, true, attemptsCount);
      setPuzzles((prev) =>
        prev.map((item) => (item.id === activePuzzle.id ? { ...item, solved: true } : item))
      );
      return;
    }

    // Play opponent's forced reply after short pause
    setBoardFen(chess.fen());
    const replyUci = activePuzzle.movesUci[nextStep];
    setTimeout(() => {
      try {
        const nextChess = new Chess(chess.fen());
        const rep = nextChess.move({
          from: replyUci.slice(0, 2),
          to: replyUci.slice(2, 4),
          promotion: replyUci[4],
        });
        if (rep) {
          setBoardFen(nextChess.fen());
          setLastMove({ from: rep.from, to: rep.to });
          setStepIdx(nextStep + 1);
          setStatus("playing");
        }
      } catch {
        // ignore
      }
    }, 320);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
            {t.puzzles.title}
          </h1>
          <p className="mt-1 text-xs text-slate-400">{t.puzzles.subtitle}</p>
        </div>

        {userStats && (
          <div className="flex gap-3">
            <div className="rounded-xl border border-white/10 bg-navy-850 px-4 py-2">
              <span className="block text-[10px] uppercase text-slate-400">{t.puzzles.rating}</span>
              <span className="font-mono text-lg font-bold text-accent-300">
                {userStats.puzzleRating}
              </span>
            </div>
            <div className="rounded-xl border border-white/10 bg-navy-850 px-4 py-2">
              <span className="block text-[10px] uppercase text-slate-400">{t.puzzles.streak}</span>
              <span className="flex items-center gap-1 font-mono text-lg font-bold text-amber-300">
                <Flame size={16} /> {userStats.dailyStreak}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="mb-6 flex flex-wrap gap-3">
        <select
          aria-label={t.puzzles.theme}
          value={theme}
          onChange={(e) => setTheme(e.target.value)}
          className="rounded-xl border border-white/10 bg-navy-850 px-3 py-2 text-xs font-semibold text-white"
        >
          <option value="all">{locale === "tr" ? "Tüm Temalar" : "All Themes"}</option>
          <option value="mate_in_1">{locale === "tr" ? "1 Hamlede Mat" : "Mate in 1"}</option>
          <option value="mate_in_2">{locale === "tr" ? "2 Hamlede Mat" : "Mate in 2"}</option>
          <option value="mate_in_3">{locale === "tr" ? "3 Hamlede Mat" : "Mate in 3"}</option>
          <option value="tactics">{locale === "tr" ? "Taktik" : "Tactics"}</option>
          <option value="defensive">{locale === "tr" ? "Savunma" : "Defensive"}</option>
          <option value="endgame">{locale === "tr" ? "Oyunsonu" : "Endgame"}</option>
          <option value="best_move">{locale === "tr" ? "En İyi Hamle" : "Find Best Move"}</option>
        </select>

        <select
          aria-label={t.puzzles.difficulty}
          value={difficulty}
          onChange={(e) => setDifficulty(e.target.value)}
          className="rounded-xl border border-white/10 bg-navy-850 px-3 py-2 text-xs font-semibold text-white"
        >
          <option value="all">{locale === "tr" ? "Tüm Zorluklar" : "All Difficulties"}</option>
          <option value="beginner">Beginner</option>
          <option value="intermediate">Intermediate</option>
          <option value="advanced">Advanced</option>
          <option value="master">Master</option>
        </select>
      </div>

      {activePuzzle ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="flex justify-center lg:col-span-7">
            <ChessBoard
              fen={boardFen || activePuzzle.fen}
              orientation={playerColor}
              interactive={status !== "solved"}
              allowedColor={playerColor}
              lastMove={lastMove}
              highlightSquares={hintSquare ? [hintSquare] : []}
              boardTheme={(user?.boardTheme as "midnight") || "midnight"}
              pieceSet={(user?.pieceSet as "classic") || "classic"}
              onMove={(m) => void handlePuzzleMove(m)}
            />
          </div>

          <div className="space-y-4 lg:col-span-5">
            <div className="panel-surface rounded-2xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {activePuzzle.isDaily && (
                    <span className="rounded-full bg-accent-600/25 px-2.5 py-0.5 text-[11px] font-bold text-accent-300 ring-1 ring-accent-500/40">
                      {t.puzzles.dailyPuzzle}
                    </span>
                  )}
                  <span className="font-mono text-xs text-slate-400">
                    ★ {activePuzzle.rating} · {activePuzzle.difficulty}
                  </span>
                </div>
                {activePuzzle.solved && (
                  <span className="flex items-center gap-1 text-xs font-semibold text-emerald-400">
                    <CheckCircle2 size={14} /> {locale === "tr" ? "Çözüldü" : "Solved"}
                  </span>
                )}
              </div>

              <h2 className="mt-3 font-display text-xl font-bold text-white">
                {locale === "tr" ? activePuzzle.titleTr : activePuzzle.titleEn}
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                {playerColor === "w"
                  ? locale === "tr"
                    ? "Beyaz oynar • "
                    : "White to move • "
                  : locale === "tr"
                    ? "Siyah oynar • "
                    : "Black to move • "}
                {t.puzzles.yourMove}
              </p>

              {status === "wrong" && (
                <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2.5 text-xs font-semibold text-rose-200">
                  <XCircle size={16} /> {t.puzzles.wrongMove}
                </div>
              )}

              {status === "solved" && (
                <div className="mt-4 space-y-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 p-4">
                  <div className="flex items-center gap-2 text-sm font-bold text-emerald-300">
                    <CheckCircle2 size={18} /> {t.puzzles.solved}
                  </div>
                  <p className="text-xs leading-relaxed text-emerald-100">
                    {locale === "tr" ? activePuzzle.explanationTr : activePuzzle.explanationEn}
                  </p>
                </div>
              )}

              <div className="mt-5 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const nextUci = activePuzzle.movesUci[stepIdx];
                    if (nextUci) setHintSquare(nextUci.slice(0, 2));
                  }}
                  className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-navy-850 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-accent-400"
                >
                  <Lightbulb size={14} className="text-amber-300" /> {t.puzzles.hint}
                </button>
                <button
                  type="button"
                  onClick={() => initBoardForPuzzle(activePuzzle)}
                  className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-navy-850 px-3.5 py-2 text-xs font-semibold text-slate-200"
                >
                  <RefreshCw size={14} /> {t.puzzles.retry}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveIndex((i) => (i + 1) % puzzles.length)}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-accent-600 px-4 py-2 text-xs font-bold text-white shadow-glow"
                >
                  <Puzzle size={14} /> {t.puzzles.nextPuzzle}
                </button>
              </div>
            </div>

            {/* Puzzle List Picker */}
            <div className="panel-surface rounded-2xl p-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
                {locale === "tr" ? "Bulmaca Listesi" : "Puzzle Queue"} ({puzzles.length})
              </p>
              <div className="max-h-56 space-y-1.5 overflow-y-auto">
                {puzzles.map((p, idx) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition ${
                      idx === activeIndex
                        ? "bg-accent-600/25 text-white ring-1 ring-accent-500/40"
                        : "bg-navy-950/50 text-slate-300 hover:bg-white/5"
                    }`}
                  >
                    <span className="truncate font-medium">
                      {locale === "tr" ? p.titleTr : p.titleEn}
                    </span>
                    <span className="ml-2 flex shrink-0 items-center gap-2 font-mono text-[11px] text-slate-400">
                      {p.solved && <CheckCircle2 size={13} className="text-emerald-400" />}
                      {p.rating}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="panel-surface rounded-2xl p-10 text-center text-sm text-slate-400">
          {t.common.empty}
        </div>
      )}
    </div>
  );
}

export default function PuzzlesPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-sm text-slate-400">Loading...</div>}>
      <PuzzlesInner />
    </Suspense>
  );
}

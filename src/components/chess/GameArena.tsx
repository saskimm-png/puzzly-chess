"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Chess } from "chess.js";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Download,
  Flag,
  Handshake,
  Maximize2,
  Minimize2,
  RotateCw,
  ShieldAlert,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import {
  BOARD_THEMES,
  ChessBoard,
  type BoardThemeName,
} from "@/components/chess/ChessBoard";
import { ChessPieceSvg, type PieceCode, type PieceSetName } from "@/components/chess/ChessPieces";
import { playChessSound } from "@/components/chess/sound";
import type { PublicGameState } from "@/lib/services/game-manager";

function formatClock(ms: number): string {
  if (ms <= 0) return "0:00";
  const totalSec = Math.ceil(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (ms < 10_000) {
    return `0:0${(ms / 1000).toFixed(1)}`;
  }
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

const PIECE_VALUES: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 };

function computeCaptured(fen: string) {
  const startCounts: Record<string, number> = {
    wP: 8, wN: 2, wB: 2, wR: 2, wQ: 1,
    bP: 8, bN: 2, bB: 2, bR: 2, bQ: 1,
  };
  const current: Record<string, number> = {};
  const placement = fen.split(" ")[0] || "";
  for (const ch of placement) {
    if (/[pnbrqPNBRQ]/.test(ch)) {
      const color = ch === ch.toUpperCase() ? "w" : "b";
      const code = `${color}${ch.toUpperCase()}`;
      current[code] = (current[code] || 0) + 1;
    }
  }
  const capturedByWhite: PieceCode[] = [];
  const capturedByBlack: PieceCode[] = [];
  let wMat = 0;
  let bMat = 0;

  for (const type of ["Q", "R", "B", "N", "P"]) {
    const wMissing = Math.max(0, startCounts[`w${type}`] - (current[`w${type}`] || 0));
    const bMissing = Math.max(0, startCounts[`b${type}`] - (current[`b${type}`] || 0));
    for (let i = 0; i < bMissing; i++) capturedByWhite.push(`b${type}` as PieceCode);
    for (let i = 0; i < wMissing; i++) capturedByBlack.push(`w${type}` as PieceCode);
    wMat += (current[`w${type}`] || 0) * PIECE_VALUES[type.toLowerCase()];
    bMat += (current[`b${type}`] || 0) * PIECE_VALUES[type.toLowerCase()];
  }
  return { capturedByWhite, capturedByBlack, advantage: wMat - bMat };
}

export function GameArena({
  initialGame,
  guestToken = null,
  onRestartAi,
}: {
  initialGame: PublicGameState;
  guestToken?: string | null;
  onRestartAi?: () => void;
}) {
  const { locale, t, user, pushToast } = useApp();
  const [game, setGame] = useState<PublicGameState>(initialGame);
  const [orientation, setOrientation] = useState<"w" | "b">(() => {
    if (user && initialGame.blackId === user.id && initialGame.whiteId !== user.id) return "b";
    if (initialGame.isVsAi && initialGame.whiteId === null && initialGame.blackName !== "Stockfish Lv." && !initialGame.whiteName.startsWith("Guest")) {
      return initialGame.whiteName.startsWith("Stockfish") ? "b" : "w";
    }
    return "w";
  });
  const [boardTheme, setBoardTheme] = useState<BoardThemeName>(
    (user?.boardTheme as BoardThemeName) || "midnight"
  );
  const [pieceSet, setPieceSet] = useState<PieceSetName>(
    (user?.pieceSet as PieceSetName) || "classic"
  );
  const [soundEnabled, setSoundEnabled] = useState<boolean>(user?.soundEnabled ?? true);
  const [fullscreen, setFullscreen] = useState(false);
  const [confirmResign, setConfirmResign] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState<"fair_play" | "harassment" | "stalling" | "other">("fair_play");
  const [reportDetails, setReportDetails] = useState("");
  const [viewPly, setViewPly] = useState<number | null>(null);
  const [premove, setPremove] = useState<{ from: string; to: string; promotion?: string } | null>(null);

  // Sync clocks smoothly on client without mutating authoritative state
  const [displayClocks, setDisplayClocks] = useState({
    w: initialGame.whiteMsLeft,
    b: initialGame.blackMsLeft,
    syncedAt: Date.now(),
  });

  const prevMoveCountRef = useRef(initialGame.moves.length);
  const prevStatusRef = useRef(initialGame.status);
  const wsRef = useRef<WebSocket | null>(null);

  const applyNewState = useCallback(
    (next: PublicGameState) => {
      setGame(next);
      setDisplayClocks({
        w: next.whiteMsLeft,
        b: next.blackMsLeft,
        syncedAt: Date.now(),
      });

      if (next.moves.length > prevMoveCountRef.current) {
        const last = next.moves[next.moves.length - 1];
        if (next.inCheck) playChessSound("check", soundEnabled);
        else if (last?.san.includes("O-O")) playChessSound("castle", soundEnabled);
        else if (last?.san.includes("x")) playChessSound("capture", soundEnabled);
        else playChessSound("move", soundEnabled);
        setViewPly(null);
      }
      prevMoveCountRef.current = next.moves.length;

      if (next.status === "completed" && prevStatusRef.current === "active") {
        playChessSound("gameover", soundEnabled);
      }
      prevStatusRef.current = next.status;
    },
    [soundEnabled]
  );

  // Keep initialGame synced when parent restarts AI game
  useEffect(() => {
    setGame(initialGame);
    prevMoveCountRef.current = initialGame.moves.length;
    prevStatusRef.current = initialGame.status;
    setViewPly(null);
    setPremove(null);
    setDisplayClocks({
      w: initialGame.whiteMsLeft,
      b: initialGame.blackMsLeft,
      syncedAt: Date.now(),
    });
    if (user && initialGame.blackId === user.id && initialGame.whiteId !== user.id) {
      setOrientation("b");
    } else if (initialGame.isVsAi && initialGame.whiteName.startsWith("Stockfish")) {
      setOrientation("b");
    } else {
      setOrientation("w");
    }
  }, [initialGame, user]);

  // Determine player's allowed color
  const myColor: "w" | "b" | null = useMemo(() => {
    if (game.isVsAi) {
      return game.whiteName.startsWith("Stockfish") ? "b" : "w";
    }
    if (!user) return null;
    if (game.whiteId === user.id) return "w";
    if (game.blackId === user.id) return "b";
    return null;
  }, [game, user]);

  // WebSocket + Polling safety net
  useEffect(() => {
    let closed = false;
    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${proto}//${window.location.host}/ws`;

    const connectWs = () => {
      try {
        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;
        ws.onopen = () => {
          ws.send(JSON.stringify({ type: "subscribe_game", gameId: game.id }));
        };
        ws.onmessage = (evt) => {
          try {
            const payload = JSON.parse(evt.data);
            if (payload.type === "game_state" && payload.game?.id === game.id) {
              applyNewState(payload.game);
            } else if (payload.type === "action_error" && payload.error) {
              pushToast(String(payload.error), "error");
            }
          } catch {
            // ignore
          }
        };
      } catch {
        // fallback polling handles it
      }
    };

    connectWs();

    const pollInterval = setInterval(async () => {
      if (closed || game.status !== "active") return;
      try {
        const res = await fetch(`/api/games/${game.id}`, { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          if (data.game) applyNewState(data.game);
        }
      } catch {
        // ignore
      }
    }, 1500);

    return () => {
      closed = true;
      clearInterval(pollInterval);
      wsRef.current?.close();
    };
  }, [applyNewState, game.id, game.status, pushToast]);

  // 100ms local clock ticker
  const [nowTick, setNowTick] = useState(Date.now());
  useEffect(() => {
    if (game.status !== "active" || game.initialMs <= 0 || game.moves.length === 0) return;
    const id = setInterval(() => setNowTick(Date.now()), 120);
    return () => clearInterval(id);
  }, [game.initialMs, game.moves.length, game.status]);

  const elapsed = Math.max(0, nowTick - displayClocks.syncedAt);
  const liveWhiteMs =
    game.status === "active" && game.initialMs > 0 && game.moves.length >= 1 && game.turn === "w"
      ? Math.max(0, displayClocks.w - elapsed)
      : displayClocks.w;
  const liveBlackMs =
    game.status === "active" && game.initialMs > 0 && game.moves.length >= 1 && game.turn === "b"
      ? Math.max(0, displayClocks.b - elapsed)
      : displayClocks.b;

  const submitMove = useCallback(
    async (move: { from: string; to: string; promotion?: string }) => {
      const res = await fetch(`/api/games/${game.id}/move`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...move, guestToken }),
      });
      const data = await res.json().catch(() => null);
      if (data?.game) {
        applyNewState(data.game);
      } else if (!res.ok) {
        playChessSound("error", soundEnabled);
        pushToast(data?.error || t.common.error, "error");
      }
    },
    [applyNewState, game.id, guestToken, pushToast, soundEnabled, t.common.error]
  );

  // Execute queued premove automatically when turn becomes ours
  useEffect(() => {
    if (!premove || game.status !== "active" || !myColor || game.turn !== myColor) return;
    const pm = premove;
    setPremove(null);
    const probe = new Chess(game.fen);
    const legal = probe
      .moves({ verbose: true })
      .find((m) => m.from === pm.from && m.to === pm.to);
    if (legal) {
      void submitMove({ from: pm.from, to: pm.to, promotion: pm.promotion });
    }
  }, [game.fen, game.status, game.turn, myColor, premove, submitMove]);

  const handleResign = async () => {
    setConfirmResign(false);
    const res = await fetch(`/api/games/${game.id}/resign`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ guestToken }),
    });
    const data = await res.json().catch(() => null);
    if (data?.game) applyNewState(data.game);
  };

  const handleDrawAction = async (action: "offer" | "accept" | "decline") => {
    const res = await fetch(`/api/games/${game.id}/draw`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, guestToken }),
    });
    const data = await res.json().catch(() => null);
    if (data?.declinedByAi) {
      pushToast(
        locale === "tr" ? "Stockfish beraberlik teklifini reddetti." : "Stockfish declined the draw offer.",
        "info"
      );
    } else if (data?.game) {
      applyNewState(data.game);
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    const opponentId =
      user && game.whiteId === user.id ? game.blackId : game.whiteId;
    if (!opponentId) return;
    const res = await fetch("/api/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        reportedUserId: opponentId,
        gameId: game.id,
        reason: reportReason,
        details: reportDetails,
      }),
    });
    if (res.ok) {
      setReportOpen(false);
      setReportDetails("");
      pushToast(
        locale === "tr" ? "Rapor moderasyon ekibine iletildi." : "Report submitted for review.",
        "success"
      );
    } else {
      const d = await res.json().catch(() => null);
      pushToast(d?.error || t.common.error, "error");
    }
  };

  const activeMoveIndex = viewPly !== null ? viewPly - 1 : game.moves.length - 1;
  const displayedFen =
    viewPly === 0
      ? "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"
      : activeMoveIndex >= 0 && game.moves[activeMoveIndex]
        ? game.moves[activeMoveIndex].fenAfter
        : game.fen;

  const displayedLastMove =
    activeMoveIndex >= 0 && game.moves[activeMoveIndex]
      ? {
          from: game.moves[activeMoveIndex].uci.slice(0, 2),
          to: game.moves[activeMoveIndex].uci.slice(2, 4),
        }
      : null;

  const captured = useMemo(() => computeCaptured(displayedFen), [displayedFen]);
  const isViewingHistory = viewPly !== null && viewPly < game.moves.length;

  const movePairs = useMemo(() => {
    const pairs: Array<{ num: number; w?: typeof game.moves[number]; b?: typeof game.moves[number] }> = [];
    for (let i = 0; i < game.moves.length; i += 2) {
      pairs.push({
        num: Math.floor(i / 2) + 1,
        w: game.moves[i],
        b: game.moves[i + 1],
      });
    }
    return pairs;
  }, [game.moves]);

  const topColor = orientation === "w" ? "b" : "w";
  const bottomColor = orientation;

  const renderPlayerBar = (side: "w" | "b") => {
    const name = side === "w" ? game.whiteName : game.blackName;
    const ratingBefore = side === "w" ? game.whiteRatingBefore : game.blackRatingBefore;
    const ratingAfter = side === "w" ? game.whiteRatingAfter : game.blackRatingAfter;
    const msLeft = side === "w" ? liveWhiteMs : liveBlackMs;
    const isTurn = game.status === "active" && game.turn === side;
    const connected = side === "w" ? game.whiteConnected : game.blackConnected;
    const caps = side === "w" ? captured.capturedByWhite : captured.capturedByBlack;
    const matDiff =
      side === "w"
        ? captured.advantage > 0
          ? `+${captured.advantage}`
          : null
        : captured.advantage < 0
          ? `+${Math.abs(captured.advantage)}`
          : null;

    return (
      <div
        className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition ${
          isTurn
            ? "border-accent-500/60 bg-navy-800/95 shadow-glow"
            : "border-white/10 bg-navy-900/80"
        }`}
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span
              className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                side === "w" ? "bg-slate-100" : "border border-slate-500 bg-slate-900"
              }`}
            />
            <span className="truncate text-sm font-bold text-white">{name}</span>
            {ratingBefore !== null && (
              <span className="font-mono text-xs text-slate-400">
                ({ratingBefore}
                {ratingAfter !== null && ratingAfter !== ratingBefore && (
                  <span className={ratingAfter > ratingBefore ? "text-emerald-400" : "text-rose-400"}>
                    {" "}
                    → {ratingAfter}
                  </span>
                )}
                )
              </span>
            )}
            {!game.isVsAi && !connected && game.status === "active" && (
              <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300">
                {locale === "tr" ? "Bağlantı koptu" : "Reconnecting"}
              </span>
            )}
          </div>
          {caps.length > 0 && (
            <div className="mt-1 flex flex-wrap items-center gap-0.5">
              {caps.map((pc, idx) => (
                <span key={`${pc}-${idx}`} className="inline-block h-4 w-4">
                  <ChessPieceSvg piece={pc} pieceSet={pieceSet} />
                </span>
              ))}
              {matDiff && <span className="ml-1 font-mono text-[11px] font-bold text-accent-300">{matDiff}</span>}
            </div>
          )}
        </div>

        {game.initialMs > 0 && (
          <div
            data-testid={`clock-${side}`}
            className={`rounded-lg px-3 py-1.5 font-mono text-lg font-bold tracking-tight ${
              isTurn
                ? msLeft < 15_000
                  ? "bg-rose-600/30 text-rose-200 ring-1 ring-rose-500/50"
                  : "bg-accent-600/25 text-white ring-1 ring-accent-500/50"
                : "bg-navy-950/70 text-slate-400"
            }`}
          >
            {formatClock(msLeft)}
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      className={
        fullscreen
          ? "fixed inset-0 z-50 overflow-y-auto bg-navy-950 p-4"
          : "mx-auto max-w-7xl px-4 py-6"
      }
    >
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left / Center Board Column */}
        <div className="flex flex-col items-center lg:col-span-7">
          <div className="w-full max-w-[min(92vw,560px)] space-y-2.5">
            {renderPlayerBar(topColor)}

            <ChessBoard
              fen={displayedFen}
              orientation={orientation}
              interactive={!isViewingHistory && game.status === "active" && myColor !== null}
              allowedColor={myColor ?? "both"}
              lastMove={displayedLastMove}
              boardTheme={boardTheme}
              pieceSet={pieceSet}
              allowPremove={Boolean(user?.premoveEnabled ?? true)}
              premove={premove}
              onPremoveChange={setPremove}
              onMove={(m) => void submitMove(m)}
              sizeClassName="w-full"
            />

            {renderPlayerBar(bottomColor)}
          </div>
        </div>

        {/* Right Controls & Move History Panel */}
        <div className="space-y-4 lg:col-span-5">
          {/* Status Banner */}
          <div className="panel-surface rounded-2xl p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="rounded-md bg-accent-600/20 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-accent-300">
                  {game.mode.toUpperCase()} · {game.timeControlLabel} ·{" "}
                  {game.rated ? t.play.rated : t.play.casual}
                </span>
                <p className="mt-1.5 text-sm font-bold text-white">
                  {game.status === "active"
                    ? myColor && game.turn === myColor
                      ? t.play.yourTurn
                      : game.isVsAi
                        ? t.play.engineThinking
                        : t.play.opponentTurn
                    : `${t.play.gameOver}: ${game.result} (${game.termination || ""})`}
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  title={t.play.flipBoard}
                  onClick={() => setOrientation((o) => (o === "w" ? "b" : "w"))}
                  className="rounded-lg border border-white/10 bg-navy-850 p-2 text-slate-300 hover:text-white"
                >
                  <RotateCw size={16} />
                </button>
                <button
                  type="button"
                  title={t.play.sound}
                  onClick={() => setSoundEnabled((s) => !s)}
                  className="rounded-lg border border-white/10 bg-navy-850 p-2 text-slate-300 hover:text-white"
                >
                  {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
                </button>
                <button
                  type="button"
                  title={t.play.fullscreen}
                  onClick={() => setFullscreen((f) => !f)}
                  className="rounded-lg border border-white/10 bg-navy-850 p-2 text-slate-300 hover:text-white"
                >
                  {fullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
                </button>
              </div>
            </div>

            {/* Incoming Draw Offer */}
            {game.status === "active" &&
              game.drawOfferBy &&
              myColor &&
              game.drawOfferBy !== myColor && (
                <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3">
                  <span className="text-xs font-semibold text-amber-200">{t.play.drawOffered}</span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => void handleDrawAction("accept")}
                      className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white"
                    >
                      {t.play.acceptDraw}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDrawAction("decline")}
                      className="rounded-lg border border-white/20 px-3 py-1 text-xs font-semibold text-slate-200"
                    >
                      {t.play.declineDraw}
                    </button>
                  </div>
                </div>
              )}

            {/* Active Game Actions */}
            {game.status === "active" && myColor && (
              <div className="mt-3 flex flex-wrap gap-2">
                {!confirmResign ? (
                  <button
                    type="button"
                    onClick={() => setConfirmResign(true)}
                    className="flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/20"
                  >
                    <Flag size={14} /> {t.play.resign}
                  </button>
                ) : (
                  <div className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-950/80 px-3 py-1.5">
                    <span className="text-xs text-rose-100">{t.play.confirmResign}</span>
                    <button
                      type="button"
                      onClick={() => void handleResign()}
                      className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-bold text-white"
                    >
                      {t.play.resign}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmResign(false)}
                      className="text-xs text-slate-300"
                    >
                      {t.common.cancel}
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => void handleDrawAction("offer")}
                  className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-navy-850 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-accent-400/50"
                >
                  <Handshake size={14} /> {t.play.offerDraw}
                </button>

                {onRestartAi && (
                  <button
                    type="button"
                    onClick={onRestartAi}
                    className="rounded-xl border border-white/15 bg-navy-850 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-accent-400/50"
                  >
                    {t.play.restart}
                  </button>
                )}
              </div>
            )}

            {/* Post-game Actions */}
            {game.status === "completed" && (
              <div className="mt-4 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href={`/analysis/${game.id}`}
                    className="flex items-center justify-center gap-2 rounded-xl bg-accent-600 px-3 py-2.5 text-xs font-bold text-white shadow-glow hover:bg-accent-500"
                  >
                    <Sparkles size={15} /> {t.play.analyzeGame}
                  </Link>
                  <a
                    href={`/api/games/${game.id}/pgn`}
                    className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-navy-850 px-3 py-2.5 text-xs font-semibold text-white hover:border-accent-400/50"
                  >
                    <Download size={15} /> {t.play.downloadPgn}
                  </a>
                </div>
                <div className="flex flex-wrap gap-2">
                  {onRestartAi && (
                    <button
                      type="button"
                      onClick={onRestartAi}
                      className="flex-1 rounded-xl border border-white/15 bg-navy-850 py-2 text-xs font-semibold text-white hover:border-accent-400/50"
                    >
                      {t.play.newGame}
                    </button>
                  )}
                  {!game.isVsAi && user && (
                    <button
                      type="button"
                      onClick={() => setReportOpen(true)}
                      className="flex items-center gap-1 rounded-xl border border-white/10 px-3 py-2 text-xs text-slate-400 hover:text-rose-300"
                    >
                      <ShieldAlert size={14} /> {locale === "tr" ? "Raporla" : "Report"}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Move List */}
          <div className="panel-surface rounded-2xl p-4">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                {t.play.moves} ({game.moves.length})
              </h2>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="First move"
                  onClick={() => setViewPly(0)}
                  className="rounded p-1 text-slate-400 hover:bg-white/5 hover:text-white"
                >
                  <ChevronsLeft size={15} />
                </button>
                <button
                  type="button"
                  aria-label="Previous move"
                  onClick={() =>
                    setViewPly((p) => {
                      const cur = p ?? game.moves.length;
                      return Math.max(0, cur - 1);
                    })
                  }
                  className="rounded p-1 text-slate-400 hover:bg-white/5 hover:text-white"
                >
                  <ChevronLeft size={15} />
                </button>
                <button
                  type="button"
                  aria-label="Next move"
                  onClick={() =>
                    setViewPly((p) => {
                      if (p === null) return null;
                      const next = p + 1;
                      return next >= game.moves.length ? null : next;
                    })
                  }
                  className="rounded p-1 text-slate-400 hover:bg-white/5 hover:text-white"
                >
                  <ChevronRight size={15} />
                </button>
                <button
                  type="button"
                  aria-label="Latest move"
                  onClick={() => setViewPly(null)}
                  className="rounded p-1 text-slate-400 hover:bg-white/5 hover:text-white"
                >
                  <ChevronsRight size={15} />
                </button>
              </div>
            </div>

            <div className="max-h-60 overflow-y-auto rounded-xl border border-white/5 bg-navy-950/60 p-2 font-mono text-xs">
              {movePairs.length === 0 ? (
                <p className="py-6 text-center text-slate-500">
                  {locale === "tr" ? "Henüz hamle yapılmadı." : "No moves played yet."}
                </p>
              ) : (
                <div className="space-y-0.5">
                  {movePairs.map((pair) => (
                    <div key={pair.num} className="grid grid-cols-12 items-center gap-1 py-0.5">
                      <span className="col-span-2 text-slate-500">{pair.num}.</span>
                      {pair.w && (
                        <button
                          type="button"
                          onClick={() =>
                            setViewPly(pair.w!.ply === game.moves.length ? null : pair.w!.ply)
                          }
                          className={`col-span-5 rounded px-2 py-1 text-left ${
                            activeMoveIndex === pair.w.ply - 1
                              ? "bg-accent-600/30 font-bold text-white"
                              : "text-slate-200 hover:bg-white/5"
                          }`}
                        >
                          {pair.w.san}
                        </button>
                      )}
                      {pair.b && (
                        <button
                          type="button"
                          onClick={() =>
                            setViewPly(pair.b!.ply === game.moves.length ? null : pair.b!.ply)
                          }
                          className={`col-span-5 rounded px-2 py-1 text-left ${
                            activeMoveIndex === pair.b.ply - 1
                              ? "bg-accent-600/30 font-bold text-white"
                              : "text-slate-200 hover:bg-white/5"
                          }`}
                        >
                          {pair.b.san}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Board Theme & Piece Customization */}
          <div className="panel-surface grid grid-cols-2 gap-3 rounded-2xl p-4 text-xs">
            <div>
              <label className="mb-1 block font-semibold text-slate-300">
                {t.play.boardTheme}
              </label>
              <select
                value={boardTheme}
                onChange={(e) => setBoardTheme(e.target.value as BoardThemeName)}
                className="w-full rounded-lg border border-white/10 bg-navy-950 px-2.5 py-2 text-white"
              >
                {Object.entries(BOARD_THEMES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-300">
                {t.play.pieceSet}
              </label>
              <select
                value={pieceSet}
                onChange={(e) => setPieceSet(e.target.value as PieceSetName)}
                className="w-full rounded-lg border border-white/10 bg-navy-950 px-2.5 py-2 text-white"
              >
                <option value="classic">Classic Staunton</option>
                <option value="neo">Neo Violet</option>
                <option value="royal">Royal Gold</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Report Modal */}
      {reportOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/80 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSubmitReport}
            className="panel-surface w-full max-w-md rounded-2xl p-6"
          >
            <h3 className="font-display text-lg font-bold text-white">
              {locale === "tr" ? "Oyuncu / Adil Oyun Bildirimi" : "Report Player / Fair Play"}
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              {locale === "tr"
                ? "Bildirimler otomatik yasaklama yapmaz; moderatör incelemesine alınır."
                : "Reports are reviewed carefully by human moderators with match telemetry."}
            </p>
            <div className="mt-4 space-y-3">
              <select
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value as typeof reportReason)}
                className="w-full rounded-xl border border-white/10 bg-navy-950 px-3 py-2 text-sm text-white"
              >
                <option value="fair_play">Fair Play / Engine Assistance</option>
                <option value="stalling">Stalling / Time Wasting</option>
                <option value="harassment">Unsporting Behavior</option>
                <option value="other">Other</option>
              </select>
              <textarea
                required
                minLength={5}
                rows={3}
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                placeholder={
                  locale === "tr" ? "Lütfen detayı açıklayın..." : "Describe the issue..."
                }
                className="w-full rounded-xl border border-white/10 bg-navy-950 p-3 text-sm text-white"
              />
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="rounded-xl border border-white/15 px-4 py-2 text-xs font-semibold text-slate-300"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                className="rounded-xl bg-accent-600 px-4 py-2 text-xs font-semibold text-white"
              >
                {locale === "tr" ? "Gönder" : "Submit"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

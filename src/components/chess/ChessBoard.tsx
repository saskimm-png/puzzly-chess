"use client";

import React, { useMemo, useState } from "react";
import { Chess, type Square } from "chess.js";
import { ChessPieceSvg, type PieceCode, type PieceSetName } from "./ChessPieces";

export type BoardThemeName = "midnight" | "slate" | "emerald" | "walnut";

export const BOARD_THEMES: Record<
  BoardThemeName,
  { light: string; dark: string; lightCoord: string; darkCoord: string; label: string }
> = {
  midnight: {
    light: "#cdd5e3",
    dark: "#475478",
    lightCoord: "#334155",
    darkCoord: "#cbd5e1",
    label: "Midnight Navy",
  },
  slate: {
    light: "#d8dee9",
    dark: "#56637a",
    lightCoord: "#334155",
    darkCoord: "#e2e8f0",
    label: "Charcoal Slate",
  },
  emerald: {
    light: "#ebecd0",
    dark: "#638a55",
    lightCoord: "#3f5e36",
    darkCoord: "#ecfdf5",
    label: "Tournament Green",
  },
  walnut: {
    light: "#ebd5b3",
    dark: "#9c6b43",
    lightCoord: "#5c3a1e",
    darkCoord: "#fef3c7",
    label: "Classic Walnut",
  },
};

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"] as const;
const RANKS = ["8", "7", "6", "5", "4", "3", "2", "1"] as const;

export interface ChessBoardProps {
  fen: string;
  orientation?: "w" | "b";
  interactive?: boolean;
  allowedColor?: "w" | "b" | "both";
  lastMove?: { from: string; to: string } | null;
  highlightSquares?: string[];
  arrow?: { from: string; to: string; color?: string } | null;
  boardTheme?: BoardThemeName;
  pieceSet?: PieceSetName;
  allowPremove?: boolean;
  premove?: { from: string; to: string; promotion?: string } | null;
  onPremoveChange?: (pm: { from: string; to: string; promotion?: string } | null) => void;
  onMove?: (move: { from: string; to: string; promotion?: "q" | "r" | "b" | "n" }) => void;
  sizeClassName?: string;
}

function squareToPercentCenter(sq: string, orientation: "w" | "b"): { x: number; y: number } {
  const f = FILES.indexOf(sq[0] as (typeof FILES)[number]);
  const r = Number(sq[1]);
  if (f < 0 || Number.isNaN(r)) return { x: 50, y: 50 };
  const col = orientation === "w" ? f : 7 - f;
  const row = orientation === "w" ? 8 - r : r - 1;
  return { x: col * 12.5 + 6.25, y: row * 12.5 + 6.25 };
}

export function ChessBoard({
  fen,
  orientation = "w",
  interactive = true,
  allowedColor = "both",
  lastMove = null,
  highlightSquares = [],
  arrow = null,
  boardTheme = "midnight",
  pieceSet = "classic",
  allowPremove = false,
  premove = null,
  onPremoveChange,
  onMove,
  sizeClassName = "w-full max-w-[min(92vw,560px)]",
}: ChessBoardProps) {
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [dragFrom, setDragFrom] = useState<string | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: string;
    to: string;
    color: "w" | "b";
  } | null>(null);

  const chess = useMemo(() => {
    try {
      return new Chess(fen);
    } catch {
      return new Chess();
    }
  }, [fen]);

  const turn = chess.turn();
  const inCheck = chess.inCheck();
  const theme = BOARD_THEMES[boardTheme] ?? BOARD_THEMES.midnight;

  const boardGrid = useMemo(() => chess.board(), [chess]);

  const pieceAtSquare = (sq: string): { type: string; color: "w" | "b" } | null => {
    const fileIdx = FILES.indexOf(sq[0] as (typeof FILES)[number]);
    const rankNum = Number(sq[1]);
    if (fileIdx < 0 || rankNum < 1 || rankNum > 8) return null;
    const rowIdx = 8 - rankNum;
    const cell = boardGrid[rowIdx]?.[fileIdx];
    return cell ? { type: cell.type, color: cell.color } : null;
  };

  const kingInCheckSquare = useMemo(() => {
    if (!inCheck) return null;
    for (let r = 0; r < 8; r++) {
      for (let f = 0; f < 8; f++) {
        const cell = boardGrid[r][f];
        if (cell && cell.type === "k" && cell.color === turn) {
          return `${FILES[f]}${8 - r}`;
        }
      }
    }
    return null;
  }, [boardGrid, inCheck, turn]);

  const legalTargets = useMemo(() => {
    const map = new Map<string, { capture: boolean; promotion: boolean }>();
    if (!selectedSquare) return map;
    const isTurnMatch = allowedColor === "both" || allowedColor === turn;
    if (!isTurnMatch) return map;

    const moves = chess.moves({ square: selectedSquare as Square, verbose: true });
    for (const m of moves) {
      const existing = map.get(m.to);
      map.set(m.to, {
        capture: Boolean(m.captured) || Boolean(existing?.capture),
        promotion: Boolean(m.promotion) || Boolean(existing?.promotion),
      });
    }
    return map;
  }, [allowedColor, chess, selectedSquare, turn]);

  const orderedFiles = orientation === "w" ? FILES : [...FILES].reverse();
  const orderedRanks = orientation === "w" ? RANKS : [...RANKS].reverse();

  const tryCommitMove = (from: string, to: string) => {
    if (!interactive || !onMove) return;

    const isPlayersTurn = allowedColor === "both" || allowedColor === turn;
    const piece = pieceAtSquare(from);
    if (!piece) return;

    if (!isPlayersTurn) {
      if (allowPremove && piece.color === allowedColor) {
        const isPromo =
          piece.type === "p" &&
          ((piece.color === "w" && to[1] === "8") || (piece.color === "b" && to[1] === "1"));
        onPremoveChange?.({ from, to, promotion: isPromo ? "q" : undefined });
        setSelectedSquare(null);
      }
      return;
    }

    const candidates = chess.moves({ square: from as Square, verbose: true }).filter((m) => m.to === to);
    if (candidates.length === 0) {
      return;
    }

    const needsPromotion = candidates.some((m) => Boolean(m.promotion));
    if (needsPromotion) {
      setPendingPromotion({ from, to, color: piece.color });
      setSelectedSquare(null);
      return;
    }

    setSelectedSquare(null);
    onMove({ from, to });
  };

  const handleSquareClick = (sq: string) => {
    if (!interactive) return;

    // Clear existing premove if user clicks during opponent's turn
    const isPlayersTurn = allowedColor === "both" || allowedColor === turn;
    if (!isPlayersTurn && premove && !selectedSquare) {
      onPremoveChange?.(null);
    }

    const clickedPiece = pieceAtSquare(sq);
    const canControlPiece =
      clickedPiece &&
      (allowedColor === "both" ||
        clickedPiece.color === allowedColor ||
        (allowPremove && clickedPiece.color === allowedColor));

    if (selectedSquare === sq) {
      setSelectedSquare(null);
      return;
    }

    if (selectedSquare) {
      if (isPlayersTurn && legalTargets.has(sq)) {
        tryCommitMove(selectedSquare, sq);
        return;
      }
      if (!isPlayersTurn && allowPremove) {
        const selPiece = pieceAtSquare(selectedSquare);
        if (selPiece && selPiece.color === allowedColor && (!clickedPiece || clickedPiece.color !== allowedColor)) {
          tryCommitMove(selectedSquare, sq);
          return;
        }
      }
    }

    if (canControlPiece && (isPlayersTurn ? clickedPiece.color === turn : allowPremove)) {
      setSelectedSquare(sq);
    } else {
      setSelectedSquare(null);
    }
  };

  const highlightSet = new Set(highlightSquares);

  const arrowCoords = arrow
    ? {
        from: squareToPercentCenter(arrow.from, orientation),
        to: squareToPercentCenter(arrow.to, orientation),
        color: arrow.color || "#a78bfa",
      }
    : null;

  return (
    <div className={`relative select-none ${sizeClassName}`}>
      <div
        role="grid"
        aria-label="Chessboard"
        className="relative grid aspect-square w-full grid-cols-8 grid-rows-8 overflow-hidden rounded-xl border-2 border-slate-700/70 shadow-card"
      >
        {orderedRanks.map((rank, rIdx) =>
          orderedFiles.map((file, fIdx) => {
            const sq = `${file}${rank}`;
            const fileCode = file.charCodeAt(0) - 97;
            const rankNum = Number(rank);
            const isLight = (fileCode + rankNum) % 2 === 1;
            const piece = pieceAtSquare(sq);
            const pieceCode = piece
              ? (`${piece.color}${piece.type.toUpperCase()}` as PieceCode)
              : null;

            const isSelected = selectedSquare === sq;
            const isLastMove = lastMove?.from === sq || lastMove?.to === sq;
            const isPremove = premove?.from === sq || premove?.to === sq;
            const isHighlighted = highlightSet.has(sq);
            const isKingCheck = kingInCheckSquare === sq;
            const legalInfo = legalTargets.get(sq);

            const bg = isLight ? theme.light : theme.dark;
            const coordColor = isLight ? theme.lightCoord : theme.darkCoord;

            return (
              <button
                key={sq}
                type="button"
                data-square={sq}
                aria-label={`Square ${sq}${pieceCode ? ` ${pieceCode}` : ""}`}
                onClick={() => handleSquareClick(sq)}
                onDragOver={(e) => {
                  if (interactive) e.preventDefault();
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const fromSq = e.dataTransfer.getData("text/plain") || dragFrom;
                  setDragFrom(null);
                  if (fromSq && fromSq !== sq) {
                    tryCommitMove(fromSq, sq);
                  }
                }}
                style={{ backgroundColor: bg }}
                className="relative flex items-center justify-center p-[6%] focus:z-10"
              >
                {/* Last move tint */}
                {isLastMove && (
                  <span className="pointer-events-none absolute inset-0 bg-amber-300/35" />
                )}
                {/* Custom highlight (lesson/analysis) */}
                {isHighlighted && (
                  <span className="pointer-events-none absolute inset-0 bg-accent-500/35 ring-2 ring-inset ring-accent-400/70" />
                )}
                {/* Selected square */}
                {isSelected && (
                  <span className="pointer-events-none absolute inset-0 bg-accent-500/45" />
                )}
                {/* Premove square */}
                {isPremove && (
                  <span className="pointer-events-none absolute inset-0 bg-sky-500/35 ring-2 ring-inset ring-sky-300/80" />
                )}
                {/* King in check */}
                {isKingCheck && (
                  <span
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background:
                        "radial-gradient(circle, rgba(239,68,68,0.85) 0%, rgba(220,38,38,0.45) 55%, transparent 80%)",
                    }}
                  />
                )}

                {/* Coordinates */}
                {fIdx === 0 && (
                  <span
                    style={{ color: coordColor }}
                    className="pointer-events-none absolute left-1 top-0.5 text-[10px] font-bold leading-none opacity-80"
                  >
                    {rank}
                  </span>
                )}
                {rIdx === 7 && (
                  <span
                    style={{ color: coordColor }}
                    className="pointer-events-none absolute bottom-0.5 right-1 text-[10px] font-bold leading-none opacity-80"
                  >
                    {file}
                  </span>
                )}

                {/* Piece */}
                {pieceCode && (
                  <div
                    draggable={
                      interactive &&
                      (allowedColor === "both" || piece?.color === allowedColor)
                    }
                    onDragStart={(e) => {
                      setDragFrom(sq);
                      setSelectedSquare(sq);
                      e.dataTransfer.setData("text/plain", sq);
                      e.dataTransfer.effectAllowed = "move";
                    }}
                    className="relative z-10 h-full w-full transition-transform duration-100 active:scale-105"
                  >
                    <ChessPieceSvg piece={pieceCode} pieceSet={pieceSet} />
                  </div>
                )}

                {/* Legal move indicator */}
                {legalInfo && !legalInfo.capture && (
                  <span className="pointer-events-none relative z-20 h-[28%] w-[28%] rounded-full bg-slate-900/35" />
                )}
                {legalInfo && legalInfo.capture && (
                  <span className="pointer-events-none absolute inset-[6%] z-20 rounded-full border-[4px] border-slate-900/40" />
                )}
              </button>
            );
          })
        )}

        {/* Analysis / Lesson Vector Arrow Overlay */}
        {arrowCoords && (
          <svg
            viewBox="0 0 100 100"
            className="pointer-events-none absolute inset-0 z-20 h-full w-full"
          >
            <defs>
              <marker
                id="puzzly-arrowhead"
                markerWidth="4"
                markerHeight="4"
                refX="2.4"
                refY="2"
                orient="auto"
              >
                <polygon points="0 0, 4 2, 0 4" fill={arrowCoords.color} />
              </marker>
            </defs>
            <line
              x1={arrowCoords.from.x}
              y1={arrowCoords.from.y}
              x2={arrowCoords.to.x}
              y2={arrowCoords.to.y}
              stroke={arrowCoords.color}
              strokeWidth="2.1"
              strokeOpacity="0.88"
              strokeLinecap="round"
              markerEnd="url(#puzzly-arrowhead)"
            />
          </svg>
        )}

        {/* Pawn Promotion Picker Modal */}
        {pendingPromotion && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-navy-950/80 backdrop-blur-sm">
            <div className="rounded-2xl border border-accent-500/40 bg-navy-850 p-4 shadow-2xl">
              <p className="mb-3 text-center text-xs font-semibold uppercase tracking-wider text-slate-300">
                Promotion
              </p>
              <div className="flex gap-2">
                {(["q", "r", "b", "n"] as const).map((promo) => (
                  <button
                    key={promo}
                    type="button"
                    aria-label={`Promote to ${promo}`}
                    onClick={() => {
                      const { from, to } = pendingPromotion;
                      setPendingPromotion(null);
                      onMove?.({ from, to, promotion: promo });
                    }}
                    className="h-14 w-14 rounded-xl border border-white/15 bg-navy-800 p-2 transition hover:border-accent-400 hover:bg-navy-700"
                  >
                    <ChessPieceSvg
                      piece={`${pendingPromotion.color}${promo.toUpperCase()}` as PieceCode}
                      pieceSet={pieceSet}
                    />
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

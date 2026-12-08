"use client";

import React from "react";

export function RatingChart({
  points,
  height = 160,
  emptyLabel = "No rating history yet",
}: {
  points: Array<{ label: string; value: number }>;
  height?: number;
  emptyLabel?: string;
}) {
  if (points.length === 0) {
    return (
      <div
        style={{ height }}
        className="flex items-center justify-center rounded-xl border border-white/10 bg-navy-900/60 text-sm text-slate-400"
      >
        {emptyLabel}
      </div>
    );
  }

  const normalized =
    points.length === 1 ? [points[0], { ...points[0], label: "now" }] : points;

  const vals = normalized.map((p) => p.value);
  const minVal = Math.min(...vals);
  const maxVal = Math.max(...vals);
  const pad = Math.max(25, Math.round((maxVal - minVal) * 0.15));
  const yMin = minVal - pad;
  const yMax = maxVal + pad;

  const w = 520;
  const h = height;
  const px = 28;
  const py = 16;

  const coords = normalized.map((p, i) => {
    const x = px + (i / (normalized.length - 1)) * (w - px * 2);
    const y = py + (1 - (p.value - yMin) / Math.max(1, yMax - yMin)) * (h - py * 2);
    return { x, y, ...p };
  });

  const polyline = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
  const area = `${px},${h - py} ${polyline} ${w - px},${h - py}`;

  return (
    <div className="w-full overflow-hidden rounded-xl border border-white/10 bg-navy-900/60 p-2">
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full" style={{ height }}>
        <defs>
          <linearGradient id="puzzlyRatingArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#8b5cf6" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <line x1={px} y1={py} x2={w - px} y2={py} stroke="rgba(255,255,255,0.06)" />
        <line x1={px} y1={h / 2} x2={w - px} y2={h / 2} stroke="rgba(255,255,255,0.06)" />
        <line x1={px} y1={h - py} x2={w - px} y2={h - py} stroke="rgba(255,255,255,0.06)" />
        <polygon points={area} fill="url(#puzzlyRatingArea)" />
        <polyline
          fill="none"
          stroke="#a78bfa"
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
          points={polyline}
        />
        {coords.map((c, idx) => (
          <circle
            key={`${c.label}-${idx}`}
            cx={c.x}
            cy={c.y}
            r={idx === coords.length - 1 ? 4 : 2.5}
            fill="#c4b5fd"
          >
            <title>{`${c.label}: ${c.value}`}</title>
          </circle>
        ))}
        <text x={4} y={py + 4} fontSize="10" fill="#94a3b8">
          {Math.round(yMax)}
        </text>
        <text x={4} y={h - py} fontSize="10" fill="#94a3b8">
          {Math.round(yMin)}
        </text>
      </svg>
    </div>
  );
}

export function EvalGraph({
  plies,
  activePly,
  onSelectPly,
}: {
  plies: Array<{ ply: number; evalAfterCp: number; playedSan: string; classification: string }>;
  activePly: number;
  onSelectPly: (ply: number) => void;
}) {
  if (plies.length === 0) return null;

  const w = 520;
  const h = 110;
  const clampCp = (cp: number) => Math.max(-800, Math.min(800, cp));

  const coords = plies.map((p, i) => {
    const x = plies.length === 1 ? w / 2 : (i / (plies.length - 1)) * w;
    const norm = (clampCp(p.evalAfterCp) + 800) / 1600; // 0..1
    const y = (1 - norm) * (h - 12) + 6;
    return { x, y, ...p };
  });

  const line = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
  const area = `0,${h / 2} ${line} ${w},${h / 2}`;

  return (
    <div className="rounded-xl border border-white/10 bg-navy-900/70 p-2">
      <svg viewBox={`0 0 ${w} ${h}`} className="h-24 w-full cursor-pointer">
        <rect x="0" y="0" width={w} height={h / 2} fill="rgba(248,250,252,0.04)" />
        <rect x="0" y={h / 2} width={w} height={h / 2} fill="rgba(2,6,23,0.45)" />
        <line x1="0" y1={h / 2} x2={w} y2={h / 2} stroke="rgba(167,139,250,0.35)" strokeDasharray="3 3" />
        <polygon points={area} fill="rgba(167,139,250,0.22)" />
        <polyline fill="none" stroke="#c4b5fd" strokeWidth="2" points={line} />
        {coords.map((c) => {
          const isBlunder = c.classification === "blunder" || c.classification === "missed_mate";
          const isMistake = c.classification === "mistake";
          const isActive = c.ply === activePly;
          return (
            <circle
              key={c.ply}
              cx={c.x}
              cy={c.y}
              r={isActive ? 5 : isBlunder ? 3.8 : isMistake ? 3.2 : 2}
              fill={
                isActive
                  ? "#ffffff"
                  : isBlunder
                    ? "#f43f5e"
                    : isMistake
                      ? "#f59e0b"
                      : "#a78bfa"
              }
              onClick={() => onSelectPly(c.ply)}
            >
              <title>{`#${c.ply} ${c.playedSan} (${(c.evalAfterCp / 100).toFixed(1)})`}</title>
            </circle>
          );
        })}
      </svg>
    </div>
  );
}

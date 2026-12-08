"use client";

import { Crown, Shield, Sparkles, Swords } from "lucide-react";

export const AVATAR_OPTIONS = [
  { id: "knight-violet", label: "Violet Knight", bg: "from-violet-600 to-indigo-700" },
  { id: "crown-purple", label: "Royal Crown", bg: "from-purple-600 to-fuchsia-700" },
  { id: "rook-slate", label: "Obsidian Rook", bg: "from-slate-600 to-navy-800" },
  { id: "queen-emerald", label: "Emerald Queen", bg: "from-emerald-600 to-teal-700" },
  { id: "bishop-amber", label: "Amber Bishop", bg: "from-amber-600 to-orange-700" },
  { id: "king-navy", label: "Midnight King", bg: "from-blue-600 to-indigo-900" },
];

export function AvatarBadge({
  avatarId,
  username,
  size = "md",
}: {
  avatarId?: string | null;
  username?: string;
  size?: "sm" | "md" | "lg";
}) {
  const opt = AVATAR_OPTIONS.find((a) => a.id === avatarId) ?? AVATAR_OPTIONS[0];
  const dims =
    size === "sm"
      ? "h-8 w-8 text-xs"
      : size === "lg"
        ? "h-16 w-16 text-xl"
        : "h-10 w-10 text-sm";

  const iconSize = size === "sm" ? 15 : size === "lg" ? 28 : 18;

  return (
    <div
      className={`inline-flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${opt.bg} font-bold text-white shadow-inner ring-1 ring-white/20 ${dims}`}
      title={username || opt.label}
      aria-label={username || opt.label}
    >
      {avatarId === "crown-purple" ? (
        <Crown size={iconSize} />
      ) : avatarId === "rook-slate" ? (
        <Shield size={iconSize} />
      ) : avatarId === "queen-emerald" ? (
        <Sparkles size={iconSize} />
      ) : avatarId === "bishop-amber" ? (
        <Swords size={iconSize} />
      ) : (
        <span>{(username || "P").slice(0, 2).toUpperCase()}</span>
      )}
    </div>
  );
}

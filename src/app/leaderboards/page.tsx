"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Award } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { AvatarBadge } from "@/components/chess/AvatarBadge";

type LeaderboardTab =
  | "daily"
  | "weekly"
  | "monthly"
  | "bullet"
  | "blitz"
  | "rapid"
  | "puzzle"
  | "tournament";

export default function LeaderboardsPage() {
  const { locale, t } = useApp();
  const [tab, setTab] = useState<LeaderboardTab>("daily");
  const [entries, setEntries] = useState<Array<Record<string, unknown>>>([]);
  const [boundary, setBoundary] = useState<{ from: string; to: string; timezone: string } | null>(
    null
  );
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/leaderboards?tab=${tab}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        setEntries(d.entries ?? []);
        setBoundary(d.boundary ?? null);
      })
      .finally(() => setLoading(false));
  }, [tab]);

  const tabs: Array<{ key: LeaderboardTab; label: string }> = [
    { key: "daily", label: t.leaderboards.daily },
    { key: "weekly", label: t.leaderboards.weekly },
    { key: "monthly", label: t.leaderboards.monthly },
    { key: "bullet", label: "Bullet" },
    { key: "blitz", label: "Blitz" },
    { key: "rapid", label: "Rapid" },
    { key: "puzzle", label: t.nav.puzzles },
    { key: "tournament", label: t.nav.tournaments },
  ];

  const isActivityTab = tab === "daily" || tab === "weekly" || tab === "monthly" || tab === "tournament";

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6">
        <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
          {t.leaderboards.title}
        </h1>
        <p className="mt-1 text-xs text-slate-400">{t.leaderboards.subtitle}</p>
        <p className="mt-2 rounded-xl border border-accent-500/20 bg-accent-500/10 px-3 py-2 text-[11px] text-accent-200">
          {t.leaderboards.noteActivity}
          {boundary && (
            <span className="ml-2 font-mono text-slate-300">
              [{boundary.from} → {boundary.to} · {boundary.timezone}]
            </span>
          )}
        </p>
      </div>

      <div className="mb-6 flex flex-wrap gap-2">
        {tabs.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
              tab === item.key
                ? "border-accent-400 bg-accent-600/25 text-white shadow-glow"
                : "border-white/10 bg-navy-850 text-slate-300 hover:border-white/25"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="panel-surface rounded-2xl p-4 sm:p-6">
        {loading ? (
          <p className="py-10 text-center text-sm text-slate-400">{t.common.loading}</p>
        ) : entries.length === 0 ? (
          <div className="py-10 text-center">
            <Award size={28} className="mx-auto text-slate-500" />
            <p className="mt-2 text-sm text-slate-400">{t.common.empty}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-white/10 text-slate-400">
                <tr>
                  <th className="py-2.5 pr-3">{t.common.rank}</th>
                  <th className="py-2.5">{t.common.player}</th>
                  <th className="py-2.5 text-right">
                    {isActivityTab ? t.common.points : t.common.rating}
                  </th>
                  <th className="py-2.5 text-right">{t.common.games}</th>
                  {!isActivityTab && <th className="py-2.5 text-right">W/D/L</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {entries.map((row, idx) => (
                  <tr key={String(row.user_id)} className="hover:bg-white/[0.02]">
                    <td className="py-3 pr-3 font-mono font-bold text-slate-400">
                      {idx === 0 ? "🥇 1" : idx === 1 ? "🥈 2" : idx === 2 ? "🥉 3" : idx + 1}
                    </td>
                    <td className="py-3">
                      <Link
                        href={`/u/${String(row.username)}`}
                        className="flex items-center gap-2.5 font-semibold text-white hover:text-accent-300"
                      >
                        <AvatarBadge
                          avatarId={String(row.avatar_url)}
                          username={String(row.username)}
                          size="sm"
                        />
                        <span>{String(row.display_name || row.username)}</span>
                        <span className="hidden text-xs text-slate-500 sm:inline">
                          @{String(row.username)}
                        </span>
                      </Link>
                    </td>
                    <td className="py-3 text-right font-mono font-bold text-accent-300">
                      {isActivityTab ? String(row.points ?? 0) : String(row.rating ?? 1200)}
                    </td>
                    <td className="py-3 text-right font-mono text-slate-300">
                      {String(row.games_played ?? 0)}
                    </td>
                    {!isActivityTab && (
                      <td className="py-3 text-right font-mono text-slate-400">
                        {String(row.wins ?? 0)}/{String(row.draws ?? 0)}/{String(row.losses ?? 0)}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

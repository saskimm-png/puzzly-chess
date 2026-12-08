"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Award, BookOpen, Flame, History, Lock, Settings, Trophy } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { AvatarBadge } from "@/components/chess/AvatarBadge";
import { RatingChart } from "@/components/chess/RatingChart";

interface ProfilePayload {
  privateProfile: boolean;
  profile: {
    id?: string;
    username: string;
    displayName: string;
    avatarUrl: string;
    bio?: string;
    country?: string;
    isPublic: boolean;
    joinedAt?: string;
  };
  ratings?: Array<{
    category: string;
    rating: number;
    peak_rating: number;
    games_played: number;
    wins: number;
    losses: number;
    draws: number;
    current_streak: number;
    longest_streak: number;
  }>;
  ratingHistory?: Array<{ category: string; rating: number; recorded_at: string }>;
  achievements?: Array<{
    code: string;
    name_tr: string;
    name_en: string;
    description_tr: string;
    description_en: string;
    earned_at: string;
  }>;
  recentGames?: Array<Record<string, unknown>>;
  lessonCompletedCount?: number;
}

export function ProfileView({ username }: { username: string }) {
  const { locale, t, user } = useApp();
  const [data, setData] = useState<ProfilePayload | null>(null);
  const [chartCat, setChartCat] = useState<"blitz" | "bullet" | "rapid" | "puzzle">("blitz");
  const [chartRange, setChartRange] = useState<"daily" | "weekly" | "monthly" | "yearly">("monthly");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/users/${encodeURIComponent(username)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, [username]);

  const summary = useMemo(() => {
    const rList = data?.ratings ?? [];
    const gameCats = rList.filter((r) => r.category !== "puzzle");
    const totalGames = gameCats.reduce((s, r) => s + r.games_played, 0);
    const totalWins = gameCats.reduce((s, r) => s + r.wins, 0);
    const totalLosses = gameCats.reduce((s, r) => s + r.losses, 0);
    const totalDraws = gameCats.reduce((s, r) => s + r.draws, 0);
    const winPct = totalGames > 0 ? Math.round((totalWins / totalGames) * 100) : 0;
    const bestStreak = Math.max(0, ...gameCats.map((r) => r.longest_streak));
    const curStreak = Math.max(0, ...gameCats.map((r) => r.current_streak));
    const fav = [...gameCats].sort((a, b) => b.games_played - a.games_played)[0]?.category || "blitz";
    return { totalGames, totalWins, totalLosses, totalDraws, winPct, bestStreak, curStreak, fav };
  }, [data]);

  const chartPoints = useMemo(() => {
    const now = Date.now();
    const days =
      chartRange === "daily" ? 1 : chartRange === "weekly" ? 7 : chartRange === "monthly" ? 30 : 365;
    const cutoff = now - days * 86_400_000;
    return (data?.ratingHistory ?? [])
      .filter((h) => h.category === chartCat && new Date(h.recorded_at + "Z").getTime() >= cutoff)
      .map((h) => ({ label: h.recorded_at.slice(0, 10), value: h.rating }));
  }, [chartCat, chartRange, data?.ratingHistory]);

  if (loading) {
    return <div className="p-12 text-center text-sm text-slate-400">{t.common.loading}</div>;
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 text-center text-sm text-slate-400">
        {locale === "tr" ? "Oyuncu bulunamadı." : "Player not found."}
      </div>
    );
  }

  if (data.privateProfile) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <div className="panel-surface rounded-3xl p-8 text-center">
          <Lock size={28} className="mx-auto text-slate-400" />
          <h1 className="mt-3 font-display text-xl font-bold text-white">
            @{data.profile.username}
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            {locale === "tr" ? "Bu profil gizli olarak ayarlanmış." : "This profile is set to private."}
          </p>
        </div>
      </div>
    );
  }

  const isOwner = user?.username.toLowerCase() === data.profile.username.toLowerCase();

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8">
      <div className="panel-surface flex flex-wrap items-center justify-between gap-4 rounded-3xl p-6">
        <div className="flex items-center gap-4">
          <AvatarBadge avatarId={data.profile.avatarUrl} username={data.profile.username} size="lg" />
          <div>
            <h1 className="font-display text-2xl font-bold text-white">
              {data.profile.displayName}
            </h1>
            <p className="text-xs text-slate-400">
              @{data.profile.username} · {data.profile.country || "TR"} ·{" "}
              {locale === "tr" ? "Katılım" : "Joined"}: {data.profile.joinedAt?.slice(0, 10)}
            </p>
            {data.profile.bio && (
              <p className="mt-1.5 max-w-xl text-xs text-slate-300">{data.profile.bio}</p>
            )}
          </div>
        </div>

        {isOwner && (
          <div className="flex gap-2">
            <Link
              href="/history"
              className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-navy-850 px-3.5 py-2 text-xs font-semibold text-white"
            >
              <History size={14} /> {t.nav.history}
            </Link>
            <Link
              href="/settings"
              className="flex items-center gap-1.5 rounded-xl bg-accent-600 px-3.5 py-2 text-xs font-semibold text-white"
            >
              <Settings size={14} /> {t.nav.settings}
            </Link>
          </div>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {(data.ratings ?? []).map((r) => (
          <div key={r.category} className="panel-surface rounded-2xl p-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold uppercase tracking-wider text-accent-300">
                {r.category}
              </span>
              <span className="font-mono text-slate-400">Peak {r.peak_rating}</span>
            </div>
            <p className="mt-1 font-mono text-2xl font-bold text-white">{r.rating}</p>
            <p className="mt-1 text-[11px] text-slate-400">
              {r.games_played} {t.common.games} · {r.wins}W / {r.draws}D / {r.losses}L
            </p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="panel-surface grid grid-cols-2 gap-3 rounded-2xl p-5 lg:col-span-4">
          <div>
            <span className="text-[11px] text-slate-400">{t.common.games}</span>
            <p className="font-mono text-xl font-bold text-white">{summary.totalGames}</p>
          </div>
          <div>
            <span className="text-[11px] text-slate-400">{t.common.winRate}</span>
            <p className="font-mono text-xl font-bold text-emerald-300">{summary.winPct}%</p>
          </div>
          <div>
            <span className="text-[11px] text-slate-400">
              {locale === "tr" ? "Mevcut / En Uzun Seri" : "Current / Best Streak"}
            </span>
            <p className="flex items-center gap-1 font-mono text-lg font-bold text-amber-300">
              <Flame size={15} /> {summary.curStreak} / {summary.bestStreak}
            </p>
          </div>
          <div>
            <span className="text-[11px] text-slate-400">
              {locale === "tr" ? "Favori Tempo" : "Favorite Mode"}
            </span>
            <p className="font-mono text-lg font-bold uppercase text-white">{summary.fav}</p>
          </div>
          <div className="col-span-2 border-t border-white/10 pt-3">
            <span className="flex items-center gap-1.5 text-xs text-slate-300">
              <BookOpen size={14} className="text-accent-300" />
              {locale === "tr" ? "Tamamlanan Akademi Dersi" : "Academy Lessons Completed"}:{" "}
              <strong className="font-mono text-white">{data.lessonCompletedCount ?? 0}</strong>
            </span>
          </div>
        </div>

        <div className="panel-surface rounded-2xl p-5 lg:col-span-8">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1.5">
              {(["bullet", "blitz", "rapid", "puzzle"] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setChartCat(c)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold uppercase ${
                    chartCat === c ? "bg-accent-600 text-white" : "bg-navy-950 text-slate-400"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
            <div className="flex gap-1.5">
              {(["daily", "weekly", "monthly", "yearly"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setChartRange(r)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold capitalize ${
                    chartRange === r ? "bg-white/15 text-white" : "text-slate-400"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <RatingChart
            points={chartPoints}
            emptyLabel={
              locale === "tr"
                ? "Bu aralık için dereceli maç grafiği henüz yok."
                : "No rated graph data in this range yet."
            }
          />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="panel-surface rounded-2xl p-5 lg:col-span-5">
          <h2 className="mb-3 flex items-center gap-2 font-display text-base font-bold text-white">
            <Award size={17} className="text-accent-300" />
            {locale === "tr" ? "Kazanılan Başarımlar" : "Earned Achievements"} (
            {data.achievements?.length ?? 0})
          </h2>
          {(data.achievements?.length ?? 0) === 0 ? (
            <p className="py-4 text-xs text-slate-400">{t.common.empty}</p>
          ) : (
            <div className="space-y-2">
              {data.achievements?.map((a) => (
                <div
                  key={a.code}
                  className="flex items-center gap-3 rounded-xl border border-accent-500/30 bg-accent-600/10 p-3"
                >
                  <Trophy size={18} className="shrink-0 text-amber-300" />
                  <div>
                    <p className="text-xs font-bold text-white">
                      {locale === "tr" ? a.name_tr : a.name_en}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {locale === "tr" ? a.description_tr : a.description_en}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="panel-surface rounded-2xl p-5 lg:col-span-7">
          <h2 className="mb-3 font-display text-base font-bold text-white">
            {locale === "tr" ? "Son Tamamlanan Maçlar" : "Recent Matches"}
          </h2>
          {(data.recentGames?.length ?? 0) === 0 ? (
            <p className="py-4 text-xs text-slate-400">{t.common.empty}</p>
          ) : (
            <div className="space-y-2">
              {data.recentGames?.map((g) => (
                <div
                  key={String(g.id)}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-navy-950/60 px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <span className="font-semibold text-white">{String(g.white_name)}</span>{" "}
                    <span className="text-slate-500">vs</span>{" "}
                    <span className="font-semibold text-white">{String(g.black_name)}</span>
                    <span className="ml-2 font-mono text-[11px] text-slate-400">
                      {String(g.time_control_label)} · {String(g.result)}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <Link
                      href={`/game/${String(g.id)}`}
                      className="rounded-lg border border-white/10 px-2.5 py-1 text-[11px] text-slate-200 hover:border-accent-400"
                    >
                      {locale === "tr" ? "İncele" : "Replay"}
                    </Link>
                    <Link
                      href={`/analysis/${String(g.id)}`}
                      className="rounded-lg bg-accent-600/20 px-2.5 py-1 text-[11px] font-semibold text-accent-200"
                    >
                      AI
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

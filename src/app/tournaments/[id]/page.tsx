"use client";

import React, { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Play, Trophy, Users } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { formatTimezoneDateTime } from "@/lib/i18n/types";

interface TournamentDetail {
  id: string;
  titleTr: string;
  titleEn: string;
  descriptionTr: string;
  descriptionEn: string;
  format: string;
  timeControlLabel: string;
  status: string;
  startsAt: string;
  currentRound: number;
  roundsTotal: number;
  participantCount: number;
  isRegistered: boolean;
  activeGameId: string | null;
}

export default function TournamentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { locale, t, user, pushToast } = useApp();
  const [tournament, setTournament] = useState<TournamentDetail | null>(null);
  const [standings, setStandings] = useState<Array<Record<string, unknown>>>([]);
  const [pairings, setPairings] = useState<Array<Record<string, unknown>>>([]);

  const load = useCallback(async () => {
    const res = await fetch(`/api/tournaments/${id}`, { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setTournament(d.tournament);
      setStandings(d.standings ?? []);
      setPairings(d.pairings ?? []);
    }
  }, [id]);

  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), 5000);
    return () => clearInterval(timer);
  }, [load]);

  const handleToggleRegister = async () => {
    if (!tournament) return;
    const action = tournament.isRegistered ? "withdraw" : "register";
    const res = await fetch(`/api/tournaments/${tournament.id}/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const d = await res.json();
    if (!res.ok) {
      pushToast(d.error || t.common.error, "error");
      return;
    }
    await load();
  };

  if (!tournament) {
    return <div className="p-12 text-center text-sm text-slate-400">{t.common.loading}</div>;
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <Link
        href="/tournaments"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent-300 hover:underline"
      >
        <ArrowLeft size={14} /> {t.tournaments.title}
      </Link>

      <div className="panel-surface mt-4 rounded-3xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="rounded-full bg-accent-600/20 px-3 py-0.5 text-xs font-bold uppercase text-accent-300">
              {tournament.status} · {tournament.format.toUpperCase()} · {tournament.timeControlLabel}
            </span>
            <h1 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">
              {locale === "tr" ? tournament.titleTr : tournament.titleEn}
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              {locale === "tr" ? tournament.descriptionTr : tournament.descriptionEn}
            </p>
            <p className="mt-2 text-xs text-slate-300">
              {formatTimezoneDateTime(tournament.startsAt, locale, "Europe/Istanbul")} (Europe/Istanbul) ·{" "}
              <Users size={13} className="inline" /> {tournament.participantCount}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {tournament.activeGameId && (
              <Link
                href={`/game/${tournament.activeGameId}`}
                className="flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white"
              >
                <Play size={14} /> {t.tournaments.playNextMatch}
              </Link>
            )}
            {user && tournament.status !== "completed" && (
              <button
                type="button"
                onClick={() => void handleToggleRegister()}
                className={`rounded-xl px-5 py-2.5 text-xs font-bold ${
                  tournament.isRegistered
                    ? "border border-rose-500/40 bg-rose-500/15 text-rose-200"
                    : "bg-accent-600 text-white shadow-glow"
                }`}
              >
                {tournament.isRegistered ? t.tournaments.withdraw : t.tournaments.register}
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Standings */}
        <div className="panel-surface rounded-2xl p-5 lg:col-span-7">
          <h2 className="mb-4 flex items-center gap-2 font-display text-base font-bold text-white">
            <Trophy size={17} className="text-accent-300" /> {t.tournaments.standings}
          </h2>
          {standings.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">{t.common.empty}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-slate-400">
                  <tr>
                    <th className="py-2">#</th>
                    <th className="py-2">{t.common.player}</th>
                    <th className="py-2">{t.common.rating}</th>
                    <th className="py-2">{t.common.points}</th>
                    <th className="py-2">TB</th>
                    <th className="py-2">W/D/L</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {standings.map((s, idx) => (
                    <tr key={String(s.user_id)}>
                      <td className="py-2.5 font-mono text-slate-400">{idx + 1}</td>
                      <td className="py-2.5 font-semibold text-white">
                        <Link href={`/u/${String(s.username)}`} className="hover:text-accent-300">
                          {String(s.username)}
                        </Link>
                      </td>
                      <td className="py-2.5 font-mono text-slate-300">{String(s.rating)}</td>
                      <td className="py-2.5 font-mono font-bold text-accent-300">{String(s.score)}</td>
                      <td className="py-2.5 font-mono text-slate-400">{String(s.tiebreak)}</td>
                      <td className="py-2.5 font-mono text-slate-400">
                        {String(s.wins)}/{String(s.draws)}/{String(s.losses)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Pairings */}
        <div className="panel-surface rounded-2xl p-5 lg:col-span-5">
          <h2 className="mb-4 font-display text-base font-bold text-white">
            {t.tournaments.pairings}
          </h2>
          {pairings.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">{t.common.empty}</p>
          ) : (
            <div className="space-y-2">
              {pairings.map((p) => (
                <div
                  key={String(p.id)}
                  className="flex items-center justify-between rounded-xl border border-white/10 bg-navy-950/60 px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-mono text-[11px] text-slate-500">
                      R{String(p.round_number)}{" "}
                    </span>
                    <span className="font-semibold text-white">{String(p.white_username)}</span>
                    <span className="mx-1.5 text-slate-500">vs</span>
                    <span className="font-semibold text-white">
                      {p.black_username ? String(p.black_username) : "BYE"}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-accent-300">{String(p.result)}</span>
                    {Boolean(p.game_id) && (
                      <Link
                        href={`/game/${String(p.game_id)}`}
                        className="rounded bg-white/10 px-2 py-0.5 text-[11px] text-white hover:bg-accent-600"
                      >
                        {locale === "tr" ? "İzle" : "View"}
                      </Link>
                    )}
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

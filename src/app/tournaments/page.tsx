"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CalendarClock, Globe, Trophy, Users } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { formatTimezoneDateTime } from "@/lib/i18n/types";

interface TournamentItem {
  id: string;
  slug: string;
  titleTr: string;
  titleEn: string;
  descriptionTr: string;
  descriptionEn: string;
  format: "arena" | "swiss";
  category: string;
  timeControlLabel: string;
  durationMinutes: number;
  status: "upcoming" | "live" | "completed" | "cancelled";
  startsAt: string;
  endsAt: string | null;
  participantCount: number;
  isRegistered: boolean;
}

function formatCountdown(targetIso: string): string {
  const diff = new Date(targetIso).getTime() - Date.now();
  if (diff <= 0) return "0m";
  const mins = Math.floor(diff / 60_000);
  const hrs = Math.floor(mins / 60);
  const remM = mins % 60;
  return hrs > 0 ? `${hrs}h ${remM}m` : `${remM}m`;
}

export default function TournamentsPage() {
  const { locale, t, user, pushToast } = useApp();
  const [tournaments, setTournaments] = useState<TournamentItem[]>([]);
  const [tab, setTab] = useState<"all" | "live" | "upcoming" | "completed">("all");
  const [tzMode, setTzMode] = useState<"Europe/Istanbul" | "local">("Europe/Istanbul");

  const load = useCallback(async () => {
    const res = await fetch("/api/tournaments", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setTournaments(data.tournaments ?? []);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const localTz =
    typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "UTC";
  const activeTz = tzMode === "local" ? localTz : "Europe/Istanbul";

  const handleRegister = async (id: string, action: "register" | "withdraw") => {
    const res = await fetch(`/api/tournaments/${id}/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const d = await res.json();
    if (!res.ok) {
      pushToast(d.error || t.common.error, "error");
      return;
    }
    pushToast(
      action === "register"
        ? locale === "tr"
          ? "Turnuvaya kayıt olundu!"
          : "Registered for tournament!"
        : locale === "tr"
          ? "Turnuvadan çekildiniz."
          : "Withdrawn from tournament.",
      "success"
    );
    await load();
  };

  const visible = tournaments.filter((x) => (tab === "all" ? true : x.status === tab));

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
            {t.tournaments.title}
          </h1>
          <p className="mt-1 text-xs text-slate-400">{t.tournaments.subtitle}</p>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-navy-850 px-3 py-1.5 text-xs">
          <Globe size={14} className="text-accent-300" />
          <span className="text-slate-400">{t.tournaments.timezoneNote}:</span>
          <select
            value={tzMode}
            onChange={(e) => setTzMode(e.target.value as "Europe/Istanbul" | "local")}
            className="bg-transparent font-semibold text-white outline-none"
          >
            <option value="Europe/Istanbul" className="bg-navy-900">
              Europe/Istanbul (TSİ)
            </option>
            <option value="local" className="bg-navy-900">
              Local ({localTz})
            </option>
          </select>
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-6 flex flex-wrap gap-2">
        {(["all", "live", "upcoming", "completed"] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`rounded-xl border px-4 py-2 text-xs font-semibold transition ${
              tab === k
                ? "border-accent-400 bg-accent-600/25 text-white"
                : "border-white/10 bg-navy-850 text-slate-300"
            }`}
          >
            {k === "all"
              ? locale === "tr"
                ? "Tümü"
                : "All"
              : t.tournaments[k]}
          </button>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {visible.map((trn) => (
          <div key={trn.id} className="panel-surface flex flex-col justify-between rounded-2xl p-5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                    trn.status === "live"
                      ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40"
                      : trn.status === "upcoming"
                        ? "bg-accent-500/20 text-accent-300 ring-1 ring-accent-500/40"
                        : "bg-slate-700/50 text-slate-400"
                  }`}
                >
                  {trn.status}
                </span>
                <span className="font-mono text-xs text-slate-400">
                  {trn.format.toUpperCase()} · {trn.timeControlLabel}
                </span>
              </div>

              <Link
                href={`/tournaments/${trn.id}`}
                className="mt-3 block font-display text-lg font-bold text-white hover:text-accent-300"
              >
                {locale === "tr" ? trn.titleTr : trn.titleEn}
              </Link>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                {locale === "tr" ? trn.descriptionTr : trn.descriptionEn}
              </p>

              <div className="mt-4 space-y-1.5 text-xs text-slate-300">
                <div className="flex items-center gap-2">
                  <CalendarClock size={14} className="text-accent-300" />
                  <span>{formatTimezoneDateTime(trn.startsAt, locale, activeTz)}</span>
                  {trn.status === "upcoming" && (
                    <span className="ml-auto font-mono text-[11px] text-amber-300">
                      {formatCountdown(trn.startsAt)}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Users size={14} className="text-accent-300" />
                  <span>
                    {trn.participantCount} {t.tournaments.participants} · {trn.durationMinutes}m
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-5 flex gap-2 border-t border-white/10 pt-4">
              <Link
                href={`/tournaments/${trn.id}`}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-navy-850 py-2 text-xs font-semibold text-white hover:border-accent-400"
              >
                <Trophy size={14} /> {t.tournaments.standings}
              </Link>
              {user && trn.status !== "completed" && trn.status !== "cancelled" && (
                <button
                  type="button"
                  onClick={() =>
                    void handleRegister(trn.id, trn.isRegistered ? "withdraw" : "register")
                  }
                  className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                    trn.isRegistered
                      ? "border border-rose-500/40 bg-rose-500/15 text-rose-200"
                      : "bg-accent-600 text-white shadow-glow hover:bg-accent-500"
                  }`}
                >
                  {trn.isRegistered ? t.tournaments.withdraw : t.tournaments.register}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

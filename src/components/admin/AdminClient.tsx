"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Activity, BookOpen, ShieldCheck, Trophy, Users } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";

interface OverviewData {
  stats: {
    totalUsers: number;
    bannedUsers: number;
    activeGames: number;
    completedGames: number;
    openReports: number;
    totalPuzzles: number;
    totalLessons: number;
    totalArticles: number;
    liveTournaments: number;
  };
  health: {
    database: string;
    engine: { available: boolean; engineName: string; mode: string };
    uptimeSec: number;
  };
  users: Array<Record<string, unknown>>;
  reports: Array<Record<string, unknown>>;
  tournaments: Array<Record<string, unknown>>;
  puzzles: Array<Record<string, unknown>>;
  lessons: Array<Record<string, unknown>>;
  articles: Array<Record<string, unknown>>;
  auditLogs: Array<Record<string, unknown>>;
}

export function AdminClient() {
  const { locale, t, pushToast } = useApp();
  const [data, setData] = useState<OverviewData | null>(null);
  const [tab, setTab] = useState<"overview" | "users" | "reports" | "tournaments" | "content" | "audit">(
    "overview"
  );

  // Tournament form
  const [trnTitleTr, setTrnTitleTr] = useState("");
  const [trnTitleEn, setTrnTitleEn] = useState("");
  const [trnFormat, setTrnFormat] = useState<"arena" | "swiss">("arena");
  const [trnMinutes, setTrnMinutes] = useState(3);
  const [trnInc, setTrnInc] = useState(2);
  const [trnDuration, setTrnDuration] = useState(45);
  const [trnStartsAt, setTrnStartsAt] = useState(() =>
    new Date(Date.now() + 3600_000).toISOString().slice(0, 16)
  );

  // Puzzle form
  const [puzTitleTr, setPuzTitleTr] = useState("");
  const [puzTitleEn, setPuzTitleEn] = useState("");
  const [puzFen, setPuzFen] = useState("6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1");
  const [puzMoves, setPuzMoves] = useState("d1d8");
  const [puzRating, setPuzRating] = useState(1100);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/overview", { cache: "no-store" });
    if (res.ok) {
      setData(await res.json());
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleBan = async (userId: string, currentlyBanned: boolean) => {
    const res = await fetch(`/api/admin/users/${userId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        isBanned: !currentlyBanned,
        banReason: !currentlyBanned ? "Moderated via Admin Dashboard" : "",
      }),
    });
    if (res.ok) {
      pushToast(t.common.success, "success");
      await load();
    } else {
      const d = await res.json().catch(() => null);
      pushToast(d?.error || t.common.error, "error");
    }
  };

  const resolveReport = async (
    reportId: string,
    status: "reviewed" | "dismissed" | "actioned",
    banReportedUser = false
  ) => {
    const res = await fetch(`/api/admin/reports/${reportId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status,
        banReportedUser,
        resolutionNote: `Resolved as ${status}`,
      }),
    });
    if (res.ok) {
      pushToast(t.common.success, "success");
      await load();
    }
  };

  const createTournament = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/tournaments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        titleTr: trnTitleTr,
        titleEn: trnTitleEn,
        descriptionTr: `${trnTitleTr} (${trnMinutes}+${trnInc})`,
        descriptionEn: `${trnTitleEn} (${trnMinutes}+${trnInc})`,
        format: trnFormat,
        minutes: trnMinutes,
        increment: trnInc,
        durationMinutes: trnDuration,
        startsAt: new Date(trnStartsAt).toISOString(),
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      pushToast(d.error || t.common.error, "error");
      return;
    }
    setTrnTitleTr("");
    setTrnTitleEn("");
    pushToast(t.common.success, "success");
    await load();
  };

  const createPuzzle = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/content", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "puzzle",
        titleTr: puzTitleTr,
        titleEn: puzTitleEn,
        fen: puzFen,
        movesUci: puzMoves.split(",").map((s) => s.trim()).filter(Boolean),
        rating: puzRating,
        theme: "tactics",
        difficulty: "intermediate",
        explanationTr: "Yönetici tarafından eklenen taktik bulmaca.",
        explanationEn: "Tactical puzzle added by platform administrator.",
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      pushToast(d.error || t.common.error, "error");
      return;
    }
    setPuzTitleTr("");
    setPuzTitleEn("");
    pushToast(t.common.success, "success");
    await load();
  };

  if (!data) {
    return <div className="p-12 text-center text-sm text-slate-400">{t.common.loading}</div>;
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent-600/20 text-accent-300 ring-1 ring-accent-500/40">
          <ShieldCheck size={22} />
        </div>
        <div>
          <h1 className="font-display text-2xl font-bold text-white">{t.nav.admin}</h1>
          <p className="text-xs text-slate-400">
            {data.health.database} · {data.health.engine.engineName} ({data.health.engine.mode}) ·
            uptime {data.health.uptimeSec}s
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-6 flex flex-wrap gap-2">
        {(
          [
            ["overview", locale === "tr" ? "Genel Bakış" : "Overview", Activity],
            ["users", locale === "tr" ? "Kullanıcılar" : "Users", Users],
            ["reports", locale === "tr" ? "Raporlar & Adil Oyun" : "Reports & Fair Play", ShieldCheck],
            ["tournaments", t.nav.tournaments, Trophy],
            ["content", locale === "tr" ? "İçerik Yönetimi" : "Content", BookOpen],
            ["audit", locale === "tr" ? "Denetim Kayıtları" : "Audit Logs", Activity],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold ${
              tab === key
                ? "border-accent-400 bg-accent-600/25 text-white"
                : "border-white/10 bg-navy-850 text-slate-300"
            }`}
          >
            <Icon size={14} /> {label}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Object.entries(data.stats).map(([k, v]) => (
            <div key={k} className="panel-surface rounded-2xl p-5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {k}
              </p>
              <p className="mt-1 font-mono text-2xl font-bold text-white">{v}</p>
            </div>
          ))}
        </div>
      )}

      {tab === "users" && (
        <div className="panel-surface overflow-x-auto rounded-2xl p-5">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 text-slate-400">
              <tr>
                <th className="py-2">Username</th>
                <th className="py-2">Email</th>
                <th className="py-2">Role</th>
                <th className="py-2">Blitz</th>
                <th className="py-2">Status</th>
                <th className="py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {data.users.map((u) => {
                const banned = Number(u.is_banned) === 1;
                return (
                  <tr key={String(u.id)}>
                    <td className="py-2.5 font-semibold text-white">{String(u.username)}</td>
                    <td className="py-2.5 text-slate-400">{String(u.email)}</td>
                    <td className="py-2.5 font-mono text-accent-300">{String(u.role)}</td>
                    <td className="py-2.5 font-mono text-slate-300">{String(u.blitz_rating)}</td>
                    <td className="py-2.5">
                      <span className={banned ? "text-rose-400" : "text-emerald-400"}>
                        {banned ? "Banned" : "Active"}
                      </span>
                    </td>
                    <td className="py-2.5 text-right">
                      {u.role !== "admin" && (
                        <button
                          type="button"
                          onClick={() => void toggleBan(String(u.id), banned)}
                          className="rounded-lg border border-white/15 px-3 py-1 text-[11px] font-semibold text-white hover:border-accent-400"
                        >
                          {banned ? "Unban" : "Ban"}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {tab === "reports" && (
        <div className="panel-surface space-y-3 rounded-2xl p-5">
          {data.reports.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">{t.common.empty}</p>
          ) : (
            data.reports.map((r) => (
              <div
                key={String(r.id)}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-navy-950/70 p-4 text-xs"
              >
                <div className="space-y-1">
                  <p className="font-bold text-white">
                    {String(r.reported_username)} ·{" "}
                    <span className="text-amber-300">{String(r.reason)}</span> ·{" "}
                    <span className="uppercase text-slate-400">{String(r.status)}</span>
                  </p>
                  <p className="text-slate-300">{String(r.details)}</p>
                  {Boolean(r.fair_play_metrics_json) && (
                    <p className="font-mono text-[11px] text-accent-300">
                      Telemetry: {String(r.fair_play_metrics_json)}
                    </p>
                  )}
                </div>
                {r.status === "open" && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => void resolveReport(String(r.id), "dismissed", false)}
                      className="rounded-lg border border-white/15 px-3 py-1.5 text-[11px]"
                    >
                      Dismiss
                    </button>
                    <button
                      type="button"
                      onClick={() => void resolveReport(String(r.id), "reviewed", false)}
                      className="rounded-lg bg-accent-600/30 px-3 py-1.5 text-[11px] text-accent-200"
                    >
                      Mark Reviewed
                    </button>
                    <button
                      type="button"
                      onClick={() => void resolveReport(String(r.id), "actioned", true)}
                      className="rounded-lg bg-rose-600 px-3 py-1.5 text-[11px] font-bold text-white"
                    >
                      Action & Ban
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {tab === "tournaments" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form onSubmit={createTournament} className="panel-surface space-y-3 rounded-2xl p-5 lg:col-span-5">
            <h2 className="font-display text-base font-bold text-white">
              {locale === "tr" ? "Yeni Turnuva Oluştur" : "Schedule Tournament"}
            </h2>
            <input
              type="text"
              required
              placeholder="Title (TR)"
              value={trnTitleTr}
              onChange={(e) => setTrnTitleTr(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-navy-950 px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              required
              placeholder="Title (EN)"
              value={trnTitleEn}
              onChange={(e) => setTrnTitleEn(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-navy-950 px-3 py-2 text-xs text-white"
            />
            <div className="grid grid-cols-3 gap-2">
              <select
                value={trnFormat}
                onChange={(e) => setTrnFormat(e.target.value as "arena" | "swiss")}
                className="rounded-xl border border-white/10 bg-navy-950 px-2 py-2 text-xs text-white"
              >
                <option value="arena">Arena</option>
                <option value="swiss">Swiss</option>
              </select>
              <input
                type="number"
                min={1}
                max={60}
                value={trnMinutes}
                onChange={(e) => setTrnMinutes(Number(e.target.value))}
                className="rounded-xl border border-white/10 bg-navy-950 px-2 py-2 text-xs text-white"
                title="Minutes"
              />
              <input
                type="number"
                min={0}
                max={30}
                value={trnInc}
                onChange={(e) => setTrnInc(Number(e.target.value))}
                className="rounded-xl border border-white/10 bg-navy-950 px-2 py-2 text-xs text-white"
                title="Increment"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="datetime-local"
                value={trnStartsAt}
                onChange={(e) => setTrnStartsAt(e.target.value)}
                className="rounded-xl border border-white/10 bg-navy-950 px-2 py-2 text-xs text-white"
              />
              <input
                type="number"
                min={10}
                max={180}
                value={trnDuration}
                onChange={(e) => setTrnDuration(Number(e.target.value))}
                className="rounded-xl border border-white/10 bg-navy-950 px-2 py-2 text-xs text-white"
                title="Duration min"
              />
            </div>
            <button type="submit" className="w-full rounded-xl bg-accent-600 py-2.5 text-xs font-bold text-white">
              Create Tournament
            </button>
          </form>

          <div className="panel-surface space-y-2 rounded-2xl p-5 lg:col-span-7">
            {data.tournaments.map((tr) => (
              <div
                key={String(tr.id)}
                className="flex items-center justify-between rounded-xl border border-white/10 bg-navy-950/60 px-3.5 py-2.5 text-xs"
              >
                <div>
                  <p className="font-bold text-white">{String(tr.title_en)}</p>
                  <p className="text-[11px] text-slate-400">
                    {String(tr.format)} · {String(tr.time_control_label)} · {String(tr.status)}
                  </p>
                </div>
                <span className="font-mono text-accent-300">
                  {String(tr.participant_count)} players
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "content" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form onSubmit={createPuzzle} className="panel-surface space-y-3 rounded-2xl p-5 lg:col-span-5">
            <h2 className="font-display text-base font-bold text-white">Add Verified Puzzle</h2>
            <input
              type="text"
              required
              placeholder="Puzzle Title (TR)"
              value={puzTitleTr}
              onChange={(e) => setPuzTitleTr(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-navy-950 px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              required
              placeholder="Puzzle Title (EN)"
              value={puzTitleEn}
              onChange={(e) => setPuzTitleEn(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-navy-950 px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              required
              placeholder="FEN"
              value={puzFen}
              onChange={(e) => setPuzFen(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-navy-950 px-3 py-2 font-mono text-xs text-white"
            />
            <input
              type="text"
              required
              placeholder="UCI moves comma-separated (e.g. d1d8)"
              value={puzMoves}
              onChange={(e) => setPuzMoves(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-navy-950 px-3 py-2 font-mono text-xs text-white"
            />
            <input
              type="number"
              value={puzRating}
              onChange={(e) => setPuzRating(Number(e.target.value))}
              className="w-full rounded-xl border border-white/10 bg-navy-950 px-3 py-2 font-mono text-xs text-white"
            />
            <button type="submit" className="w-full rounded-xl bg-accent-600 py-2.5 text-xs font-bold text-white">
              Add Puzzle
            </button>
          </form>

          <div className="panel-surface rounded-2xl p-5 lg:col-span-7">
            <p className="mb-3 text-xs font-semibold text-slate-300">
              Puzzles: {data.puzzles.length} · Lessons: {data.lessons.length} · Articles:{" "}
              {data.articles.length}
            </p>
            <div className="max-h-72 space-y-2 overflow-y-auto text-xs">
              {data.articles.map((a) => (
                <div
                  key={String(a.id)}
                  className="flex justify-between rounded-xl border border-white/10 bg-navy-950/60 px-3 py-2"
                >
                  <span className="text-white">{String(a.title_en)}</span>
                  <span className="font-mono text-slate-400">/{String(a.slug)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === "audit" && (
        <div className="panel-surface space-y-2 rounded-2xl p-5 text-xs">
          {data.auditLogs.length === 0 ? (
            <p className="py-6 text-center text-slate-400">{t.common.empty}</p>
          ) : (
            data.auditLogs.map((l) => (
              <div
                key={String(l.id)}
                className="flex flex-wrap justify-between gap-2 rounded-xl border border-white/10 bg-navy-950/60 px-3.5 py-2"
              >
                <div>
                  <span className="font-bold text-accent-300">{String(l.action)}</span>{" "}
                  <span className="text-slate-300">
                    by {String(l.actor_username || "system")} → {String(l.target_type)}{" "}
                    {String(l.target_id || "")}
                  </span>
                </div>
                <span className="font-mono text-slate-500">{String(l.created_at)}</span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Lock, Swords, XCircle } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { TIME_CONTROL_PRESETS } from "@/lib/chess/time-controls";

export default function PlayOnlinePage() {
  const router = useRouter();
  const { locale, t, user, ratings, pushToast } = useApp();
  const [selectedTc, setSelectedTc] = useState("5+0");
  const [rated, setRated] = useState(true);
  const [queued, setQueued] = useState(false);
  const [waitSeconds, setWaitSeconds] = useState(0);
  const [currentRange, setCurrentRange] = useState(100);
  const [joinedAtIso, setJoinedAtIso] = useState<string>("");

  useEffect(() => {
    if (!queued) return;
    const id = setInterval(async () => {
      try {
        const res = await fetch(
          `/api/matchmaking/status?since=${encodeURIComponent(joinedAtIso)}`,
          { cache: "no-store" }
        );
        if (!res.ok) return;
        const data = await res.json();
        if (data.matched && data.gameId) {
          setQueued(false);
          router.push(`/game/${data.gameId}`);
        } else if (data.queued) {
          setWaitSeconds(data.waitSeconds ?? 0);
          setCurrentRange(data.currentRange ?? 100);
        }
      } catch {
        // ignore transient poll error
      }
    }, 1200);
    return () => clearInterval(id);
  }, [joinedAtIso, queued, router]);

  const handleJoin = async () => {
    const nowIso = new Date().toISOString();
    setJoinedAtIso(nowIso);
    const res = await fetch("/api/matchmaking/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ timeControl: selectedTc, rated }),
    });
    const data = await res.json();
    if (!res.ok) {
      pushToast(data.error || t.common.error, "error");
      return;
    }
    if (data.matched && data.gameId) {
      router.push(`/game/${data.gameId}`);
    } else {
      setQueued(true);
      setWaitSeconds(0);
      setCurrentRange(100);
    }
  };

  const handleCancel = async () => {
    await fetch("/api/matchmaking/cancel", { method: "POST" });
    setQueued(false);
  };

  const groups: Array<{ key: "bullet" | "blitz" | "rapid"; label: string }> = [
    { key: "bullet", label: t.play.bullet },
    { key: "blitz", label: t.play.blitz },
    { key: "rapid", label: t.play.rapid },
  ];

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <div className="panel-surface rounded-3xl p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent-600/20 text-accent-300 ring-1 ring-accent-500/40">
            <Swords size={22} />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-white">{t.play.onlineMatch}</h1>
            <p className="text-xs text-slate-400">
              {locale === "tr"
                ? "Glicko-2 puan aralığına göre gerçek rakiplerle sunucu senkronlu eşleşme."
                : "Real-time server-authoritative matchmaking with Glicko-2 rating brackets."}
            </p>
          </div>
        </div>

        {!user ? (
          <div className="mt-8 rounded-2xl border border-accent-500/30 bg-navy-900/80 p-6 text-center">
            <Lock size={28} className="mx-auto text-accent-300" />
            <h2 className="mt-3 font-display text-lg font-bold text-white">
              {t.auth.authRequiredTitle}
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-400">
              {t.auth.authRequiredDesc}
            </p>
            <div className="mt-5 flex justify-center gap-3">
              <Link
                href="/login"
                className="rounded-xl bg-accent-600 px-5 py-2.5 text-xs font-bold text-white shadow-glow"
              >
                {t.nav.login}
              </Link>
              <Link
                href="/register"
                className="rounded-xl border border-white/15 px-5 py-2.5 text-xs font-semibold text-white"
              >
                {t.nav.register}
              </Link>
            </div>
          </div>
        ) : queued ? (
          <div className="mt-8 rounded-2xl border border-accent-500/40 bg-navy-900/80 p-8 text-center">
            <Loader2 size={36} className="mx-auto animate-spin text-accent-400" />
            <h2 className="mt-4 font-display text-xl font-bold text-white">{t.play.searching}</h2>
            <p className="mt-1 font-mono text-sm text-accent-300">
              {selectedTc} · {rated ? t.play.rated : t.play.casual} · ±{currentRange} Elo ({waitSeconds}s)
            </p>
            <button
              type="button"
              onClick={() => void handleCancel()}
              data-testid="cancel-queue-btn"
              className="mt-6 inline-flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-5 py-2.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/25"
            >
              <XCircle size={16} /> {t.play.cancelQueue}
            </button>
          </div>
        ) : (
          <div className="mt-7 space-y-6">
            {/* User's Current Ratings */}
            <div className="grid grid-cols-3 gap-3">
              {(["bullet", "blitz", "rapid"] as const).map((cat) => {
                const r = ratings.find((x) => x.category === cat);
                return (
                  <div
                    key={cat}
                    className="rounded-xl border border-white/10 bg-navy-900/70 px-4 py-3"
                  >
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      {cat}
                    </p>
                    <p className="mt-0.5 font-mono text-xl font-bold text-white">
                      {r?.rating ?? 1200}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Rated vs Casual */}
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setRated(true)}
                className={`flex-1 rounded-xl border py-2.5 text-xs font-semibold transition ${
                  rated
                    ? "border-accent-400 bg-accent-600/25 text-white"
                    : "border-white/10 bg-navy-900/70 text-slate-300"
                }`}
              >
                {t.play.rated} (Glicko-2)
              </button>
              <button
                type="button"
                onClick={() => setRated(false)}
                className={`flex-1 rounded-xl border py-2.5 text-xs font-semibold transition ${
                  !rated
                    ? "border-accent-400 bg-accent-600/25 text-white"
                    : "border-white/10 bg-navy-900/70 text-slate-300"
                }`}
              >
                {t.play.casual}
              </button>
            </div>

            {/* Time Controls Grouped */}
            <div className="space-y-4">
              {groups.map((grp) => (
                <div key={grp.key}>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
                    {grp.label}
                  </p>
                  <div className="grid grid-cols-3 gap-2.5">
                    {TIME_CONTROL_PRESETS.filter((p) => p.category === grp.key).map((tc) => (
                      <button
                        key={tc.id}
                        type="button"
                        data-testid={`tc-${tc.label}`}
                        onClick={() => setSelectedTc(tc.label)}
                        className={`rounded-xl border py-3 font-mono text-sm font-bold transition ${
                          selectedTc === tc.label
                            ? "border-accent-400 bg-accent-600/25 text-white shadow-glow"
                            : "border-white/10 bg-navy-900/70 text-slate-200 hover:border-white/25"
                        }`}
                      >
                        {tc.label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => void handleJoin()}
              data-testid="find-opponent-btn"
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-accent-600 to-accent-700 py-4 text-sm font-bold text-white shadow-glow transition hover:from-accent-500 hover:to-accent-600"
            >
              <Swords size={18} />
              {t.play.findOpponent} ({selectedTc})
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

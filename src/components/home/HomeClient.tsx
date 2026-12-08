"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  BookOpen,
  Cpu,
  KeyRound,
  Puzzle,
  Sparkles,
  Swords,
  Trophy,
  Users,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { ChessBoard } from "@/components/chess/ChessBoard";

export function HomeClient({
  stats,
  dailyPuzzleId,
}: {
  stats: { users: number; games: number; puzzlesSolved: number; tournaments: number };
  dailyPuzzleId: string | null;
}) {
  const { locale, t } = useApp();

  const featureCards = [
    {
      icon: Cpu,
      title: t.home.featureEngineTitle,
      desc: t.home.featureEngineDesc,
      href: "/play/computer",
    },
    {
      icon: Swords,
      title: t.home.featureMultiTitle,
      desc: t.home.featureMultiDesc,
      href: "/play/online",
    },
    {
      icon: KeyRound,
      title: t.home.featurePinTitle,
      desc: t.home.featurePinDesc,
      href: "/play/friend",
    },
    {
      icon: Sparkles,
      title: t.home.featureAiTitle,
      desc: t.home.featureAiDesc,
      href: "/history",
    },
    {
      icon: BookOpen,
      title: t.home.featureAcademyTitle,
      desc: t.home.featureAcademyDesc,
      href: "/learn",
    },
    {
      icon: Trophy,
      title: t.home.featureTournamentTitle,
      desc: t.home.featureTournamentDesc,
      href: "/tournaments",
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:py-12">
      {/* Hero Section */}
      <section className="grid items-center gap-10 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-accent-500/30 bg-accent-500/10 px-3.5 py-1 text-xs font-semibold text-accent-300">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            <span>{t.home.badge}</span>
          </div>

          <h1 className="mt-5 font-display text-3xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-[3.35rem] lg:leading-[1.08]">
            {t.home.heroTitle}
          </h1>

          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
            {t.home.heroSubtitle}
          </p>

          {/* Primary CTAs */}
          <div className="mt-7 grid gap-3 sm:grid-cols-2">
            <Link
              href="/play/online"
              className="flex items-center justify-between rounded-2xl bg-gradient-to-r from-accent-600 to-accent-700 px-5 py-3.5 text-sm font-semibold text-white shadow-glow transition hover:from-accent-500 hover:to-accent-600"
            >
              <span className="flex items-center gap-2.5">
                <Swords size={18} />
                {t.home.ctaPlayOnline}
              </span>
              <ArrowRight size={16} />
            </Link>

            <Link
              href="/play/computer"
              className="flex items-center justify-between rounded-2xl border border-white/15 bg-navy-850 px-5 py-3.5 text-sm font-semibold text-white transition hover:border-accent-400/50 hover:bg-navy-800"
            >
              <span className="flex items-center gap-2.5">
                <Cpu size={18} className="text-accent-400" />
                {t.home.ctaPlayComputer}
              </span>
              <ArrowRight size={16} className="text-slate-400" />
            </Link>

            <Link
              href="/play/friend"
              className="flex items-center justify-between rounded-2xl border border-white/15 bg-navy-850 px-5 py-3.5 text-sm font-semibold text-white transition hover:border-accent-400/50 hover:bg-navy-800"
            >
              <span className="flex items-center gap-2.5">
                <Users size={18} className="text-accent-400" />
                {t.home.ctaPlayFriend}
              </span>
              <ArrowRight size={16} className="text-slate-400" />
            </Link>

            <Link
              href={dailyPuzzleId ? `/puzzles?id=${dailyPuzzleId}` : "/puzzles"}
              className="flex items-center justify-between rounded-2xl border border-white/15 bg-navy-850 px-5 py-3.5 text-sm font-semibold text-white transition hover:border-accent-400/50 hover:bg-navy-800"
            >
              <span className="flex items-center gap-2.5">
                <Puzzle size={18} className="text-accent-400" />
                {t.home.ctaDailyPuzzle}
              </span>
              <ArrowRight size={16} className="text-slate-400" />
            </Link>
          </div>

          {/* Live Platform Stats */}
          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: t.home.statsPlayers, value: stats.users },
              { label: t.home.statsGames, value: stats.games },
              { label: t.home.statsPuzzles, value: stats.puzzlesSolved },
              { label: t.home.statsTournaments, value: stats.tournaments },
            ].map((s) => (
              <div
                key={s.label}
                className="rounded-xl border border-white/10 bg-navy-900/70 px-3.5 py-3"
              >
                <p className="font-mono text-xl font-bold text-white">{s.value}</p>
                <p className="mt-0.5 text-[11px] font-medium text-slate-400">{s.label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Hero Chessboard Showcase */}
        <div className="lg:col-span-5">
          <div className="panel-surface rounded-3xl p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between text-xs text-slate-300">
              <span className="flex items-center gap-2 font-semibold text-white">
                <span className="h-2 w-2 rounded-full bg-accent-400" />
                Stockfish 17 · {locale === "tr" ? "Canlı Motor Hazır" : "Engine Ready"}
              </span>
              <span className="font-mono text-accent-300">100% FREE</span>
            </div>
            <ChessBoard
              fen="r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQK2R w KQkq - 0 5"
              interactive={false}
              lastMove={{ from: "f8", to: "c5" }}
              boardTheme="midnight"
              pieceSet="classic"
              sizeClassName="w-full"
            />
            <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
              <span>{locale === "tr" ? "İtalyan Açılışı • C50" : "Italian Game • C50"}</span>
              <Link
                href="/learn/italian-game"
                className="font-semibold text-accent-300 hover:text-accent-200"
              >
                {locale === "tr" ? "Dersi İncele →" : "Study Opening →"}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Core Platform Pillars */}
      <section className="mt-16">
        <div className="max-w-2xl">
          <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
            {t.home.featuresTitle}
          </h2>
          <p className="mt-2 text-sm text-slate-400">{t.home.featuresSubtitle}</p>
        </div>

        <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {featureCards.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.title}
                href={card.href}
                className="panel-surface group rounded-2xl p-5 transition hover:-translate-y-0.5 hover:border-accent-500/45"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-600/20 text-accent-300 ring-1 ring-accent-500/30">
                  <Icon size={20} />
                </div>
                <h3 className="mt-4 font-display text-base font-bold text-white group-hover:text-accent-300">
                  {card.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{card.desc}</p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Quick Educational & Leaderboard Strip */}
      <section className="mt-14 grid gap-4 md:grid-cols-2">
        <Link
          href="/guides"
          className="panel-surface flex items-center justify-between rounded-2xl p-6 transition hover:border-accent-500/40"
        >
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-accent-300">
              {t.nav.guides}
            </p>
            <h3 className="mt-1 font-display text-lg font-bold text-white">
              {locale === "tr"
                ? "Satranç Kuralları, Açılışlar ve Taktik Rehberler"
                : "Chess Rules, Openings & Strategy Guides"}
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              {locale === "tr"
                ? "Türkçe ve İngilizce kapsamlı eğitim makaleleri."
                : "In-depth educational articles in English and Turkish."}
            </p>
          </div>
          <ArrowRight size={20} className="shrink-0 text-accent-300" />
        </Link>

        <Link
          href="/leaderboards"
          className="panel-surface flex items-center justify-between rounded-2xl p-6 transition hover:border-accent-500/40"
        >
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-accent-300">
              {t.nav.leaderboards}
            </p>
            <h3 className="mt-1 font-display text-lg font-bold text-white">
              {locale === "tr"
                ? "Günlük Aktivite & Glicko-2 Sıralamaları"
                : "Daily Activity & Glicko-2 Rankings"}
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              {locale === "tr"
                ? "Bullet, Blitz, Rapid, Bulmaca ve Turnuva tablolarını incele."
                : "Browse Bullet, Blitz, Rapid, Puzzle, and Tournament standings."}
            </p>
          </div>
          <Award size={22} className="shrink-0 text-accent-300" />
        </Link>
      </section>
    </div>
  );
}

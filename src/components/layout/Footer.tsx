"use client";

import Link from "next/link";
import { useApp } from "@/components/providers/AppProvider";

export function Footer() {
  const { locale, t } = useApp();

  return (
    <footer className="mt-16 border-t border-white/10 bg-navy-950/90 pb-20 lg:pb-10">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="font-display text-base font-bold tracking-wider text-white">
            PUZZLY CHESS
          </p>
          <p className="mt-1 text-xs font-medium text-accent-300">{t.slogan}</p>
          <p className="mt-3 text-xs leading-relaxed text-slate-400">
            {locale === "tr"
              ? "Stockfish 17 motoru, gerçek zamanlı çevrimiçi maçlar, PIN kodlu arkadaş odaları, etkileşimli akademi ve yapay zeka analizini bir araya getiren ücretsiz uluslararası satranç platformu."
              : "Free international chess platform uniting Stockfish 17, real-time multiplayer, private PIN friend rooms, interactive academy lessons, and post-game AI analysis."}
          </p>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            {t.nav.play}
          </h3>
          <ul className="mt-3 space-y-2 text-xs text-slate-400">
            <li>
              <Link href="/play/computer" className="hover:text-white">
                {t.nav.computer}
              </Link>
            </li>
            <li>
              <Link href="/play/online" className="hover:text-white">
                {t.nav.online}
              </Link>
            </li>
            <li>
              <Link href="/play/friend" className="hover:text-white">
                {t.nav.friends}
              </Link>
            </li>
            <li>
              <Link href="/tournaments" className="hover:text-white">
                {t.nav.tournaments}
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            {t.nav.learn}
          </h3>
          <ul className="mt-3 space-y-2 text-xs text-slate-400">
            <li>
              <Link href="/learn" className="hover:text-white">
                {t.academy.title}
              </Link>
            </li>
            <li>
              <Link href="/puzzles" className="hover:text-white">
                {t.nav.puzzles}
              </Link>
            </li>
            <li>
              <Link href="/guides" className="hover:text-white">
                {t.nav.guides}
              </Link>
            </li>
            <li>
              <Link href="/leaderboards" className="hover:text-white">
                {t.nav.leaderboards}
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            {locale === "tr" ? "Platform & Şeffaflık" : "Platform & Fairness"}
          </h3>
          <ul className="mt-3 space-y-2 text-xs text-slate-400">
            <li>
              <Link href="/guides/how-to-play-chess" className="hover:text-white">
                {locale === "tr" ? "Satranç Nasıl Oynanır?" : "How to Play Chess"}
              </Link>
            </li>
            <li>
              <Link href="/guides/chess-rules-for-beginners" className="hover:text-white">
                {locale === "tr" ? "Temel Kurallar" : "Chess Rules"}
              </Link>
            </li>
            <li>
              <Link href="/settings" className="hover:text-white">
                {t.nav.settings}
              </Link>
            </li>
            <li>
              <span className="text-slate-500">Stockfish (GPLv3) · Glicko-2 · 100% Free</span>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/5 py-4 text-center text-[11px] text-slate-500">
        © {new Date().getFullYear()} PUZZLY CHESS — {t.slogan}
      </div>
    </footer>
  );
}

# PUZZLY CHESS — Play Smarter. Think Deeper.

A complete, server-authoritative, bilingual (**Turkish & English**) international online chess platform built with Next.js 15, React 19, TypeScript, Tailwind CSS, `chess.js`, **Stockfish 17**, WebSockets (`ws`), and SQLite / PostgreSQL (Supabase-ready).

## Core Features

- **Play vs Stockfish 17** (`8` calibrated strength levels from Beginner to Maximum Strength, selectable color & time control, playable with or without an account).
- **Online Multiplayer & Matchmaking** (Bullet `1+0`, `2+1`; Blitz `3+0`, `3+2`, `5+0`; Rapid `10+0`, `10+5`, `15+10`, rated with **Glicko-2** or casual, expanding rating bracket queue, server-synchronized clocks, reconnection grace period).
- **Private Friend PIN Rooms** (unique 6-character PIN, shareable invite links, live waiting room, ready toggles, custom time controls, unrated friendly matches, automatic expiration).
- **Post-Game AI Analysis** (Stockfish 17 move-by-move centipawn & mate evaluation, accuracy %, evaluation graph, critical mistakes & missed mates, interactive variation exploration, and optional **Google Gemini** natural-language coaching).
- **Interactive Chess Academy** (16 structured lessons across Beginner, Tactics, Openings, and Endgames with board move validation and progress tracking).
- **Tactical Puzzles & Daily Streaks** (Daily puzzle in `Europe/Istanbul`, Mate in 1/2/3, Tactics, Defensive, Endgame, puzzle Glicko-2 rating).
- **Scheduled Daily Tournaments** (Arena & Swiss formats with automatic recurring daily scheduling in `Europe/Istanbul`, Buchholz tiebreaks, live standings & pairings).
- **Leaderboards & Achievements** (Daily/Weekly/Monthly activity leaderboards + All-time Bullet/Blitz/Rapid/Puzzle/Tournament rankings, plus 10 real activity badges).
- **Administrator Dashboard** (Strict server-side RBAC, user moderation, fair-play telemetry & report review, tournament scheduling, puzzle/article publishing, audit logs).
- **Technical SEO & Bilingual Content** (SSR guides, `sitemap.xml`, `robots.txt`, JSON-LD structured data, Open Graph, `hreflang`).

## Local Setup & Commands

Requirements: **Node.js 22+** (uses built-in `node:sqlite`), npm, and optionally native Stockfish (`STOCKFISH_PATH`, falls back to bundled `stockfish` WASM).

```bash
cd /home/toprak/.gemini/antigravity/scratch/puzzly-chess
cp .env.example .env
npm install
npm run db:migrate
npm run db:seed
npm run dev
```

Open `http://localhost:3000`.

### Useful Scripts

- `npm run dev` — Starts the custom HTTP + WebSocket (`/ws`) + Next.js dev server (`server.ts`).
- `npm run build` — Builds the Next.js production bundle.
- `npm run start` — Starts the production server (`NODE_ENV=production tsx server.ts`).
- `npm run typecheck` — Runs `tsc --noEmit`.
- `npm run db:migrate` — Initializes SQLite schema (and applies `supabase/migrations/*.sql` if `DATABASE_URL` is set).
- `npm run db:seed` — Idempotently seeds puzzles, lessons, articles, achievements, daily tournaments, and default admin.
- `npm test` — Runs unit and integration tests.
- `npm run test:e2e` — Runs Playwright Chromium end-to-end tests.

## Environment Variables

See `.env.example` for all supported variables. Optional integrations (`GEMINI_API_KEY`, `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`, `RESEND_API_KEY`, `DATABASE_URL`, `NEXT_PUBLIC_GA_MEASUREMENT_ID`, `NEXT_PUBLIC_GSC_VERIFICATION`) work gracefully when unset without blocking core features.

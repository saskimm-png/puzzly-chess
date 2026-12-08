# PUZZLY CHESS — Production Deployment & Publication Guide

This guide explains how PUZZLY CHESS works in production, evaluates hosting options, and walks through every step needed to publish the site on a real public domain with HTTPS, authentication, backups, and monitoring.

> **Important Note:** No domain, hosting plan, or paid API has been purchased on your behalf. Follow these steps when you are ready to publish publicly.

---

## 1. Hosting & Architecture Evaluation

PUZZLY CHESS includes **two stateful real-time components** that standard serverless-only hosting (such as Vercel Hobby Serverless Functions alone) cannot keep alive in memory:
1. A persistent **WebSocket server (`/ws`)** and authoritative in-memory **chess clock ticker** (`server.ts`).
2. A **Stockfish 17 engine worker** (`src/lib/engine/stockfish.ts`) that runs native C++ UCI searches and post-game analysis.

### Recommended Architecture Options

| Component | Option A (Simplest All-in-One) | Option B (Hybrid Split) |
| :--- | :--- | :--- |
| **App + WebSocket + Stockfish** | **Railway**, **Fly.io**, or **Render** / **Hetzner VPS** running `npm run start` (`server.ts`) | Frontend on **Vercel** + dedicated Node WS/Stockfish container on **Fly.io / Railway** |
| **Database** | **Supabase PostgreSQL** (Free tier) or persistent SQLite volume | **Supabase PostgreSQL** (`DATABASE_URL`) |
| **CDN / DNS / SSL** | **Cloudflare** Free Plan (DNS + SSL + DDoS protection) | **Cloudflare** + Vercel Edge |

**Recommendation for Launch:** Deploy `server.ts` as a single persistent Node 22 container on **Fly.io** or **Railway** (both have free/low-cost tiers with persistent WebSockets and automatic HTTPS) connected to **Supabase PostgreSQL**, fronted by **Cloudflare DNS**.

---

## 2. Step-by-Step Beginner Guide to Publishing PUZZLY CHESS

### Step 1: How to Select and Connect a Domain
1. Choose a registrar (e.g., Cloudflare Registrar, Namecheap, Porkbun) and purchase a domain such as `puzzlychess.com`.
2. Add your domain to **Cloudflare** (Free plan) by updating your registrar's nameservers to the two nameservers Cloudflare gives you.

### Step 2: Set Up the Production Database (Supabase)
1. Create a free project at [supabase.com](https://supabase.com).
2. Copy the PostgreSQL connection URI (`Settings → Database → Connection string`).
3. Apply the schema migrations located in `supabase/migrations/`:
   - `supabase/migrations/001_initial_schema.sql`
   - `supabase/migrations/002_rls_policies.sql`
   You can run `DATABASE_URL="postgresql://..." npm run db:migrate` from your machine or paste both `.sql` files into the Supabase SQL Editor.

### Step 3: Connect Hosting & Deploy the Application
1. Push your repository to a private GitHub repository.
2. Create a new project on **Railway** or **Fly.io** (or a Linux VPS with Docker/PM2):
   - **Build Command:** `npm ci && npm run build`
   - **Start Command:** `npm run start`
   - **Node Version:** `22`
   - **Optional Native Stockfish:** Install `stockfish` in the container/VM (e.g., `apt-get install -y stockfish`) and set `STOCKFISH_PATH=/usr/games/stockfish`. Otherwise, the bundled Stockfish WASM runner works automatically.
3. Set all required environment variables from `.env.example`:
   - `NODE_ENV=production`
   - `NEXT_PUBLIC_SITE_URL=https://yourdomain.com`
   - `AUTH_SECRET=<output of openssl rand -hex 32>` (never reuse the dev secret!)
   - `ADMIN_SEED_EMAIL` and `ADMIN_SEED_PASSWORD` (strong unique password!)
   - `DATABASE_URL` (your Supabase connection string)
   - Optional: `GEMINI_API_KEY` (for AI natural-language explanations), `RESEND_API_KEY` (for verification & password reset emails), `NEXT_PUBLIC_GA_MEASUREMENT_ID`, `NEXT_PUBLIC_GSC_VERIFICATION`.

### Step 4: Configure DNS & Make the Website Publicly Accessible
1. Your host (Railway / Fly.io / VPS) will give you a target hostname (CNAME) or IPv4 address (A record).
2. In Cloudflare DNS:
   - Add an `A` or `CNAME` record for `@` (root domain) pointing to your host.
   - Add a `CNAME` record for `www` pointing to `@`.
   - Keep Cloudflare proxy **enabled (orange cloud)** and make sure **WebSockets** are enabled in Cloudflare (`Network → WebSockets: ON`).

### Step 5: Enable HTTPS
1. In Cloudflare **SSL/TLS → Overview**, set SSL mode to **Full (strict)**.
2. Enable **Always Use HTTPS** and **Automatic HTTPS Rewrites** under **Edge Certificates**.
3. Ensure `NEXT_PUBLIC_SITE_URL` starts with `https://` so session cookies automatically receive the `Secure` attribute.

### Step 6: Configure Authentication & Google OAuth
1. Verify `AUTH_SECRET` is a 64-character random hex string.
2. **Google Sign-In (Optional):**
   - Open [Google Cloud Console](https://console.cloud.google.com/) → **APIs & Services → Credentials**.
   - Create an **OAuth 2.0 Client ID** (Web Application).
   - Add Authorized JavaScript origin: `https://yourdomain.com`
   - Add Authorized Redirect URI: `https://yourdomain.com/api/auth/google/callback`
   - Copy `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_REDIRECT_URI` into your hosting environment variables.
3. **Email Delivery (Optional):**
   - Create a free account on [Resend](https://resend.com), verify your sending domain via DNS records, and set `RESEND_API_KEY` and `EMAIL_FROM`.

### Step 7: Connect Google Search Console & Submit Sitemap
See the dedicated step-by-step guide in [SEO-GOOGLE.md](./SEO-GOOGLE.md).

### Step 8: Backups & Error Monitoring
- **Backups:** Enable automated daily database backups in Supabase (or schedule a daily `sqlite3 .backup` cron if running on a persistent VPS disk).
- **Monitoring:** Check `/api/health` using a free uptime monitor (e.g., UptimeRobot or Better Stack) every 5 minutes; it verifies both database connectivity and Stockfish availability.
- **Error Tracking:** Configure server stdout/stderr log retention on your host (or attach Sentry if desired).

### Step 9: Maintain and Update the Website
1. Test changes locally:
   ```bash
   npm run typecheck
   npm test
   npm run build
   ```
2. Push to `main` on GitHub to trigger an automatic zero-downtime redeploy on Railway/Fly.io.
3. If schema changes were added, run `npm run db:migrate` before or during deployment.

---

## 3. Pre-Launch Deployment Checklist

- [ ] `AUTH_SECRET` replaced with strong random 64-char hex value
- [ ] `ADMIN_SEED_PASSWORD` changed from default placeholder
- [ ] `NEXT_PUBLIC_SITE_URL` set to `https://yourdomain.com`
- [ ] `npm run build` succeeds without errors
- [ ] `/api/health` returns `{ ok: true }`
- [ ] HTTPS enforced and WebSocket `/ws` connects over `wss://`
- [ ] Google OAuth redirect URL matches `https://yourdomain.com/api/auth/google/callback`
- [ ] `robots.txt` and `sitemap.xml` reachable over HTTPS

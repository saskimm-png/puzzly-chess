# PUZZLY CHESS — Google Search Console & Analytics Guide

This beginner-friendly guide explains how to connect PUZZLY CHESS to **Google Search Console (GSC)** and **Google Analytics 4 (GA4)** once your website is deployed on a public domain.

> **Important:** Google Search Console is not connected automatically because domain ownership verification requires your real public domain and Google account.

---

## 1. How to Add Your Domain to Google Search Console
1. Sign in to [Google Search Console](https://search.google.com/search-console).
2. Click **Add Property**.
3. Choose the **Domain** property type (recommended—it covers `http`, `https`, `www`, and non-`www` together) and enter your domain (e.g., `puzzlychess.com`).

## 2. How Domain Ownership & DNS Verification Work
Google needs to confirm that you actually control the domain before showing search data or accepting sitemaps. With **DNS verification**, Google gives you a unique `TXT` string (for example, `google-site-verification=abc123...`).

## 3. How to Add the Required DNS Record
1. Log in to your DNS provider (Cloudflare, Namecheap, GoDaddy, etc.).
2. Open the **DNS Records** section for your domain.
3. Click **Add Record**:
   - **Type:** `TXT`
   - **Name / Host:** `@` (root domain)
   - **Value / Content:** Paste the exact `google-site-verification=...` token from Google.
   - **TTL:** Auto (or 300 seconds).
4. Save the record, wait 1–5 minutes, and click **Verify** in Google Search Console.
   *(Alternative: You can also paste just the verification token into `NEXT_PUBLIC_GSC_VERIFICATION` in `.env`, which automatically outputs `<meta name="google-site-verification" ... />` in `src/app/layout.tsx`.)*

## 4. How to Submit the XML Sitemap
PUZZLY CHESS automatically generates a clean XML sitemap at `/sitemap.xml` and search directives at `/robots.txt`.
1. In Google Search Console, open **Sitemaps** in the left sidebar.
2. In **Add a new sitemap**, enter: `sitemap.xml`
3. Click **Submit**.
4. Confirm the status shows **Success** and check that public pages (`/`, `/play/computer`, `/puzzles`, `/learn`, `/tournaments`, `/leaderboards`, `/guides`, `/guides/...`) are discovered while private routes (`/admin`, `/settings`, `/profile`, `/play/friend`, `/game/`) are excluded by `robots.txt`.

## 5. How to Inspect URL Indexing & Request Indexing
1. Paste any public URL (for example `https://yourdomain.com/guides/how-to-play-chess`) into the **URL Inspection** bar at the top of GSC.
2. If Google says *"URL is not on Google"*, click **Request Indexing**.
3. Repeat for your highest-priority landing and guide pages (`/` , `/play/computer`, `/puzzles`, `/learn`, `/guides`).

## 6. How to Identify SEO Errors
1. Open **Indexing → Pages** in GSC to spot `404`, redirect, or server (`5xx`) errors.
2. Check **Core Web Vitals** and **Mobile Usability** reports to ensure mobile chessboards render without horizontal overflow or layout shifts.
3. Verify bilingual `hreflang` and canonical URLs remain valid whenever adding new guides.

## 7. How to Monitor Search Performance
Open **Performance → Search results** in GSC to see:
- Which Turkish and English search queries bring visitors (e.g., *"online satranç oyna"*, *"satranç bulmacaları"*, *"how to play chess"*).
- Click-through rate (CTR) and average impressions over time.

## 8. How to Improve Organic Visibility
- Publish genuinely helpful educational guides in `/guides` (via the Admin Dashboard or `seed-articles.ts`) targeting real beginner and intermediate chess questions.
- Link related guides internally to interactive Academy lessons (`/learn`) and Puzzles (`/puzzles`).
- Never use spam backlinks, keyword stuffing, or fake ratings/reviews.

## 9. Optional Google Analytics 4 (GA4) Setup
1. Create a GA4 property at [analytics.google.com](https://analytics.google.com) and copy your **Measurement ID** (`G-XXXXXXXXXX`).
2. Add `NEXT_PUBLIC_GA_MEASUREMENT_ID=G-XXXXXXXXXX` to your hosting environment variables and redeploy.
3. `src/app/layout.tsx` loads GA4 with `{ anonymize_ip: true }` only when this variable is set. If you target EU/TR visitors in production, add a cookie consent banner matching your local privacy notice before enabling non-essential analytics cookies.

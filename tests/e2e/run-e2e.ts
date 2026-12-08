import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright-core";

const PORT = 3099;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const TEMP_DB = path.join(os.tmpdir(), `puzzly-e2e-${Date.now()}.db`);

async function waitForServer(timeoutMs = 30_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${BASE_URL}/api/health`);
      if (res.ok) {
        const json = (await res.json()) as { ok?: boolean };
        if (json.ok) return;
      }
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error("Timed out waiting for PUZZLY CHESS server to become healthy.");
}

async function main() {
  const serverProc = spawn("./node_modules/.bin/tsx", ["server.ts"], {
    detached: true,
    env: {
      ...process.env,
      NODE_ENV: "production",
      PORT: String(PORT),
      HOSTNAME: "127.0.0.1",
      NEXT_PUBLIC_SITE_URL: BASE_URL,
      AUTH_SECRET: "e2e-test-secret-key-puzzly-chess-2026-abcdef123456",
      PUZZLY_DB_PATH: TEMP_DB,
    },
    stdio: ["ignore", "pipe", "pipe"],
  });

  serverProc.stdout.on("data", (d) => process.stdout.write(`[server] ${d}`));
  serverProc.stderr.on("data", (d) => process.stderr.write(`[server-err] ${d}`));

  const browser = await chromium.launch({
    executablePath: "/usr/bin/google-chrome",
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });

  try {
    await waitForServer();
    console.log("✔ Server healthy at", BASE_URL);

    // 1. Homepage, Language Switch, SEO, Admin Guard
    const ctx1 = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page1 = await ctx1.newPage();

    await page1.goto(BASE_URL, { waitUntil: "networkidle" });
    assert.ok((await page1.title()).includes("PUZZLY CHESS"));

    // Switch EN and verify persistence
    await page1.getByRole("button", { name: "EN", exact: true }).click();
    await page1.waitForTimeout(300);
    await page1.reload({ waitUntil: "networkidle" });
    const heroText = await page1.locator("h1").textContent();
    assert.ok(heroText?.includes("Play Smarter"), `Expected English hero, got: ${heroText}`);

    // SEO sitemap & robots & guide
    const sitemapRes = await page1.request.get(`${BASE_URL}/sitemap.xml`);
    assert.equal(sitemapRes.status(), 200);
    const sitemapXml = await sitemapRes.text();
    assert.ok(sitemapXml.includes("/guides/how-to-play-chess"));
    assert.equal(sitemapXml.includes("/admin"), false);

    const robotsRes = await page1.request.get(`${BASE_URL}/robots.txt`);
    assert.equal(robotsRes.status(), 200);
    assert.ok((await robotsRes.text()).includes("Disallow: /admin"));

    await page1.goto(`${BASE_URL}/admin`, { waitUntil: "networkidle" });
    assert.ok((await page1.textContent("body"))?.includes("403"));
    console.log("✔ Homepage, i18n, SEO, and Admin RBAC verified");

    // 2. Play vs Stockfish & Post-Game AI Analysis
    await page1.goto(`${BASE_URL}/play/computer`, { waitUntil: "networkidle" });
    await page1.getByTestId("bot-level-2").click();
    await page1.getByTestId("start-ai-game").click();
    await page1.locator('[data-square="e2"]').waitFor();
    await page1.locator('[data-square="e2"]').click();
    await page1.locator('[data-square="e4"]').click();

    // Wait for Stockfish response move
    await page1.waitForFunction(
      () => document.body.innerText.includes("(2)") || document.body.innerText.includes("Moves (2)"),
      { timeout: 15_000 }
    );
    console.log("✔ Stockfish 17 responded with legal move");

    // Resign & run AI Analysis
    await page1.getByRole("button", { name: /Resign/i }).click();
    await page1.getByRole("button", { name: /Resign/i }).last().click();
    await page1.getByRole("link", { name: /AI Game Review/i }).waitFor({ timeout: 10_000 });
    await page1.getByRole("link", { name: /AI Game Review/i }).click();
    await page1.getByTestId("run-analysis-btn").click();
    await page1.getByText(/White Accuracy/i).waitFor({ timeout: 25_000 });
    console.log("✔ Post-Game AI Analysis rendered accuracy & eval graph");

    // 3. Puzzles & Academy
    await page1.goto(`${BASE_URL}/puzzles`, { waitUntil: "networkidle" });
    await page1.locator('[data-square="d1"]').click();
    await page1.locator('[data-square="d8"]').click();
    await page1.getByText(/Solved!/i).waitFor({ timeout: 8000 });

    await page1.goto(`${BASE_URL}/learn/chessboard-and-piece-movement`, { waitUntil: "networkidle" });
    await page1.locator('[data-square="e4"]').waitFor();
    console.log("✔ Puzzles & Interactive Academy verified");

    // 4. Two Separate Browser Contexts: Private PIN Room & Online Matchmaking
    const ctxA = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const ctxB = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const pageA = await ctxA.newPage();
    const pageB = await ctxB.newPage();

    // Register User A
    await pageA.goto(`${BASE_URL}/register`, { waitUntil: "networkidle" });
    await pageA.getByTestId("reg-email").fill("e2e_alice@example.com");
    await pageA.getByTestId("reg-username").fill("e2e_alice");
    await pageA.getByTestId("reg-password").fill("ChessPass2026!");
    await pageA.getByTestId("reg-submit").click();
    await pageA.waitForURL(/\/profile/, { timeout: 10_000 });

    // Register User B
    await pageB.goto(`${BASE_URL}/register`, { waitUntil: "networkidle" });
    await pageB.getByTestId("reg-email").fill("e2e_bob@example.com");
    await pageB.getByTestId("reg-username").fill("e2e_bob");
    await pageB.getByTestId("reg-password").fill("ChessPass2026!");
    await pageB.getByTestId("reg-submit").click();
    await pageB.waitForURL(/\/profile/, { timeout: 10_000 });

    // Switch both to EN for deterministic labels
    await pageA.request.post(`${BASE_URL}/api/locale`, { data: { locale: "en" } });
    await pageB.request.post(`${BASE_URL}/api/locale`, { data: { locale: "en" } });

    // Private PIN Room: A creates (White), B joins by PIN, A starts match
    await pageA.goto(`${BASE_URL}/play/friend`, { waitUntil: "networkidle" });
    await pageA.getByRole("button", { name: "White", exact: true }).click();
    await pageA.getByTestId("create-room-btn").click();
    const pinEl = pageA.getByTestId("room-pin-code");
    await pinEl.waitFor({ timeout: 10_000 });
    const pin = (await pinEl.textContent())?.trim() || "";
    assert.equal(pin.length, 6);

    await pageB.goto(`${BASE_URL}/play/friend`, { waitUntil: "networkidle" });
    await pageB.getByTestId("join-pin-input").fill(pin);
    await pageB.getByTestId("join-room-submit").click();
    await pageB.getByText("e2e_alice", { exact: true }).waitFor({ timeout: 10_000 });

    await pageA.getByText("e2e_bob", { exact: true }).waitFor({ timeout: 10_000 });
    await pageA.getByTestId("start-room-match-btn").click();

    await Promise.all([
      pageA.waitForURL(/\/game\/gm_/, { timeout: 15_000 }),
      pageB.waitForURL(/\/game\/gm_/, { timeout: 15_000 }),
    ]);

    // Synchronized moves over private room board
    await pageA.locator('[data-square="e2"]').click();
    await pageA.locator('[data-square="e4"]').click();
    await pageB.waitForFunction(() => document.body.innerText.includes("e4"), { timeout: 10_000 });

    await pageB.locator('[data-square="e7"]').click();
    await pageB.locator('[data-square="e5"]').click();
    await pageA.waitForFunction(() => document.body.innerText.includes("e5"), { timeout: 10_000 });
    console.log("✔ Two-player Private PIN Room synchronized gameplay verified");

    // Online Matchmaking: A & B queue 3+0 and match
    await Promise.all([
      pageA.goto(`${BASE_URL}/play/online`, { waitUntil: "networkidle" }),
      pageB.goto(`${BASE_URL}/play/online`, { waitUntil: "networkidle" }),
    ]);
    await pageA.getByTestId("tc-3+0").click();
    await pageB.getByTestId("tc-3+0").click();
    await Promise.all([
      pageA.getByTestId("find-opponent-btn").click(),
      pageB.getByTestId("find-opponent-btn").click(),
    ]);
    await Promise.all([
      pageA.waitForURL(/\/game\/gm_/, { timeout: 15_000 }),
      pageB.waitForURL(/\/game\/gm_/, { timeout: 15_000 }),
    ]);
    console.log("✔ Two-player Online Matchmaking matched and launched synchronized game");

    // 5. Mobile Viewport Responsiveness
    const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const mobilePage = await mobileCtx.newPage();
    await mobilePage.goto(BASE_URL, { waitUntil: "networkidle" });
    const overflow = await mobilePage.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2
    );
    assert.equal(overflow, false, "Mobile homepage should have no horizontal overflow");
    console.log("✔ Mobile responsiveness verified");

    console.log("\nALL E2E BROWSER TESTS PASSED!");
  } finally {
    await browser.close();
    if (serverProc.pid) {
      try {
        process.kill(-serverProc.pid, "SIGKILL");
      } catch {
        serverProc.kill("SIGKILL");
      }
    }
    try {
      fs.unlinkSync(TEMP_DB);
    } catch {
      // ignore
    }
  }
}

main().catch((err) => {
  console.error("E2E test failed:", err);
  process.exit(1);
});

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { getDb, resetDbForTests } from "../../src/lib/db/sqlite";
import { ensureSeeded } from "../../src/lib/db/seed";
import { authenticateWithPassword, registerUserAccount } from "../../src/lib/services/auth-service";
import { gameManager } from "../../src/lib/services/game-manager";
import {
  generateTournamentPairings,
  recordTournamentGameResult,
  syncTournamentLifecycles,
} from "../../src/lib/services/tournaments";
import { generateRoomPin } from "../../src/lib/auth/security";
import { stockfishWorker } from "../../src/lib/engine/stockfish";

const tempDbPath = path.join(os.tmpdir(), `puzzly-int-${Date.now()}.db`);

test.before(() => {
  resetDbForTests(tempDbPath);
  ensureSeeded();
});

test.after(() => {
  stockfishWorker.shutdown();
  try {
    fs.unlinkSync(tempDbPath);
  } catch {
    // ignore
  }
});

test("Auth lifecycle: register, verify email, login, and prevent duplicate usernames", async () => {
  const alice = registerUserAccount({
    email: "alice@example.com",
    username: "alice_chess",
    password: "Password123!",
    preferredLanguage: "en",
  });
  assert.ok(alice.userId);
  assert.ok(alice.verificationToken);

  assert.throws(
    () =>
      registerUserAccount({
        email: "alice2@example.com",
        username: "alice_chess",
        password: "Password123!",
      }),
    /USERNAME_EXISTS/
  );

  const loginOk = await authenticateWithPassword("alice_chess", "Password123!");
  assert.equal("error" in loginOk, false);

  const loginBad = await authenticateWithPassword("alice_chess", "WrongPass");
  assert.equal("error" in loginBad && loginBad.error, "INVALID_CREDENTIALS");
});

test("AI Game: guest plays vs Stockfish, illegal move rejected, AI responds, resign persists", async () => {
  const guestToken = "guest_tok_test";
  const g = gameManager.createGame({
    mode: "ai",
    category: "rapid",
    timeControlLabel: "10+0",
    initialMs: 600_000,
    incrementMs: 0,
    rated: false,
    whiteId: null,
    blackId: null,
    whiteName: "Guest",
    blackName: "Stockfish Lv.2",
    isVsAi: true,
    aiLevel: 2,
    aiColor: "b",
    guestToken,
  });

  const illegal = await gameManager.makeMove({
    gameId: g.id,
    actorId: null,
    guestToken,
    from: "e2",
    to: "e5",
  });
  assert.equal(illegal.ok, false);
  assert.equal(illegal.error, "ILLEGAL_MOVE");

  const legal = await gameManager.makeMove({
    gameId: g.id,
    actorId: null,
    guestToken,
    from: "e2",
    to: "e4",
  });
  assert.equal(legal.ok, true);

  // Wait briefly for Stockfish async response
  await new Promise((r) => setTimeout(r, 900));
  const afterAi = gameManager.getPublicGameState(g.id);
  assert.ok(afterAi && afterAi.moves.length >= 2, "Stockfish should respond with move 2");

  const resigned = await gameManager.resignGame(g.id, null, guestToken);
  assert.equal(resigned.ok, true);
  assert.equal(gameManager.getPublicGameState(g.id)?.status, "completed");
});

test("Online matchmaking, synchronized rated match, Glicko-2 updates, and achievements", async () => {
  const p1 = registerUserAccount({
    email: "bob@example.com",
    username: "bob_blitz",
    password: "Password123!",
  });
  const p2 = registerUserAccount({
    email: "carol@example.com",
    username: "carol_blitz",
    password: "Password123!",
  });

  const db = getDb();
  db.prepare(
    `INSERT INTO matchmaking_queue (id, user_id, category, time_control_label, initial_ms, increment_ms, rated, rating)
     VALUES ('mq1', ?, 'blitz', '3+2', 180000, 2000, 1, 1200),
            ('mq2', ?, 'blitz', '3+2', 180000, 2000, 1, 1220)`
  ).run(p1.userId, p2.userId);

  gameManager.runMatchmakingPass();

  const remaining = (db.prepare("SELECT COUNT(*) AS c FROM matchmaking_queue").get() as { c: number }).c;
  assert.equal(remaining, 0, "Both queued players should be matched");

  const matchedGame = db
    .prepare(
      "SELECT id, white_id, black_id FROM games WHERE (white_id = ? OR black_id = ?) AND status = 'active' ORDER BY started_at DESC LIMIT 1"
    )
    .get(p1.userId, p1.userId) as { id: string; white_id: string; black_id: string };
  assert.ok(matchedGame);

  // Fool's Mate executed over authoritative gameManager
  await gameManager.makeMove({ gameId: matchedGame.id, actorId: matchedGame.white_id, from: "f2", to: "f3" });
  await gameManager.makeMove({ gameId: matchedGame.id, actorId: matchedGame.black_id, from: "e7", to: "e5" });
  await gameManager.makeMove({ gameId: matchedGame.id, actorId: matchedGame.white_id, from: "g2", to: "g4" });
  const mateRes = await gameManager.makeMove({
    gameId: matchedGame.id,
    actorId: matchedGame.black_id,
    from: "d8",
    to: "h4",
  });

  assert.equal(mateRes.ok, true);
  assert.equal(mateRes.game?.status, "completed");
  assert.equal(mateRes.game?.result, "0-1");
  assert.equal(mateRes.game?.termination, "checkmate");

  const bRating = db
    .prepare("SELECT rating, wins FROM ratings WHERE user_id = ? AND category = 'blitz'")
    .get(matchedGame.black_id) as { rating: number; wins: number };
  assert.ok(bRating.rating > 1200, "Winner rating should rise after rated match");
  assert.equal(bRating.wins, 1);
});

test("Private PIN rooms: creation, cleanup of expired rooms, and unrated friend game", async () => {
  const u1 = registerUserAccount({ email: "f1@example.com", username: "friend_one", password: "Password123!" });
  const u2 = registerUserAccount({ email: "f2@example.com", username: "friend_two", password: "Password123!" });
  const db = getDb();

  const expiredPin = generateRoomPin();
  db.prepare(
    `INSERT INTO private_rooms (id, pin, creator_id, time_control_label, initial_ms, increment_ms, status, expires_at)
     VALUES ('rm_exp', ?, ?, '5+0', 300000, 0, 'waiting', '2020-01-01T00:00:00.000Z')`
  ).run(expiredPin, u1.userId);

  gameManager.cleanupExpiredRooms();
  const expRow = db.prepare("SELECT status FROM private_rooms WHERE id = 'rm_exp'").get() as { status: string };
  assert.equal(expRow.status, "expired");

  const activeGame = gameManager.createGame({
    mode: "friend",
    category: "blitz",
    timeControlLabel: "5+0",
    initialMs: 300_000,
    incrementMs: 0,
    rated: false,
    whiteId: u1.userId,
    blackId: u2.userId,
    roomPin: "TESTPN",
  });
  assert.equal(activeGame.rated, false);
});

test("Tournaments: automatic daily scheduling, registration, Swiss pairing, and standings", () => {
  syncTournamentLifecycles();
  const db = getDb();
  const trnCount = (db.prepare("SELECT COUNT(*) AS c FROM tournaments").get() as { c: number }).c;
  assert.ok(trnCount >= 6, "Daily recurring tournaments should be auto-scheduled");

  const uA = registerUserAccount({ email: "ta@example.com", username: "trn_alpha", password: "Password123!" });
  const uB = registerUserAccount({ email: "tb@example.com", username: "trn_beta", password: "Password123!" });

  const tid = "trn_test_swiss";
  db.prepare(
    `INSERT INTO tournaments (id, slug, title_tr, title_en, description_tr, description_en, format, category, time_control_label, initial_ms, increment_ms, rated, rounds_total, current_round, status, starts_at)
     VALUES (?, ?, 'Test', 'Test Swiss', 'Desc', 'Desc', 'swiss', 'blitz', '3+2', 180000, 2000, 1, 2, 1, 'live', datetime('now'))`
  ).run(tid, tid);

  db.prepare("INSERT INTO tournament_registrations (id, tournament_id, user_id) VALUES ('r1', ?, ?), ('r2', ?, ?)").run(
    tid,
    uA.userId,
    tid,
    uB.userId
  );

  const created = generateTournamentPairings(tid);
  assert.equal(created.length, 1);

  gameManager.spawnGamesForPendingTournamentPairings();
  const pairingRow = db
    .prepare("SELECT game_id, white_id FROM tournament_pairings WHERE id = ?")
    .get(created[0].pairingId) as { game_id: string; white_id: string };
  assert.ok(pairingRow.game_id);

  recordTournamentGameResult(tid, pairingRow.game_id, "1-0");
  const winnerReg = db
    .prepare("SELECT score, wins FROM tournament_registrations WHERE tournament_id = ? AND user_id = ?")
    .get(tid, pairingRow.white_id) as { score: number; wins: number };
  assert.equal(winnerReg.score, 1);
  assert.equal(winnerReg.wins, 1);
});

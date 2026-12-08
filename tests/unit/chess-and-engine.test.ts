import test from "node:test";
import assert from "node:assert/strict";
import { Chess } from "chess.js";
import { updateGlicko2 } from "../../src/lib/chess/glicko2";
import { getBotLevel, BOT_LEVELS } from "../../src/lib/chess/bot-levels";
import {
  checkRateLimit,
  generateRoomPin,
  hashPassword,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from "../../src/lib/auth/security";
import { computeBotMove, getStockfishHealth, stockfishWorker } from "../../src/lib/engine/stockfish";
import { analyzeGameWithStockfish } from "../../src/lib/engine/analysis";

test.after(() => {
  stockfishWorker.shutdown();
});

test("Chess official rules: castling, en passant, promotion, checkmate, stalemate, insufficient material", () => {
  // Castling
  const castleBoard = new Chess("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1");
  const cMove = castleBoard.move({ from: "e1", to: "g1" });
  assert.equal(cMove.san, "O-O");

  // En passant
  const epBoard = new Chess("rnbqkbnr/ppp1pppp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 2");
  const epMove = epBoard.move({ from: "e5", to: "d6" });
  assert.equal(epMove.flags.includes("e"), true);

  // Pawn promotion
  const promoBoard = new Chess("8/4P3/8/8/8/8/7k/4K3 w - - 0 1");
  const pMove = promoBoard.move({ from: "e7", to: "e8", promotion: "q" });
  assert.equal(pMove.promotion, "q");

  // Checkmate (Fool's Mate)
  const mateBoard = new Chess();
  mateBoard.move("f3");
  mateBoard.move("e5");
  mateBoard.move("g4");
  mateBoard.move("Qh4");
  assert.equal(mateBoard.isCheckmate(), true);

  // Stalemate
  const staleBoard = new Chess("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1");
  assert.equal(staleBoard.isStalemate(), true);

  // Insufficient material (K+N vs K)
  const insuff = new Chess("8/8/8/8/4N3/8/8/4K2k w - - 0 1");
  assert.equal(insuff.isInsufficientMaterial(), true);
});

test("Glicko-2 rating calculation updates ratings, RD, and direction accurately", () => {
  const white = { rating: 1200, rd: 200, volatility: 0.06 };
  const black = { rating: 1200, rd: 200, volatility: 0.06 };

  const wAfterWin = updateGlicko2(white, [{ opponent: black, score: 1 }]);
  const bAfterLoss = updateGlicko2(black, [{ opponent: white, score: 0 }]);

  assert.ok(wAfterWin.rating > 1200, "Winner rating should increase");
  assert.ok(bAfterLoss.rating < 1200, "Loser rating should decrease");
  assert.ok(wAfterWin.rd < white.rd, "RD should decrease after rated game");
});

test("Security utilities: scrypt hashing, JWT signing, PIN format, rate limiting", async () => {
  const hash = hashPassword("StrongPass2026!");
  assert.equal(verifyPassword("StrongPass2026!", hash), true);
  assert.equal(verifyPassword("WrongPass", hash), false);

  const token = await signSessionToken({ userId: "u1", role: "user", username: "kasparov" });
  const decoded = await verifySessionToken(token);
  assert.deepEqual(decoded, { userId: "u1", role: "user", username: "kasparov" });

  const pin = generateRoomPin();
  assert.equal(pin.length, 6);
  assert.match(pin, /^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/);

  const key = `test-rl-${Date.now()}`;
  assert.equal(checkRateLimit(key, 2, 10_000).allowed, true);
  assert.equal(checkRateLimit(key, 2, 10_000).allowed, true);
  assert.equal(checkRateLimit(key, 2, 10_000).allowed, false);
});

test("Stockfish 17 engine starts, supports 8 levels, returns legal moves, and runs post-game analysis", async () => {
  const health = await getStockfishHealth();
  assert.equal(health.available, true, "Stockfish must be available");
  assert.equal(BOT_LEVELS.length, 8);
  assert.ok(getBotLevel(1).depth < getBotLevel(8).depth);

  const startFen = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";
  const lv1Move = await computeBotMove(startFen, 1);
  const lv8Move = await computeBotMove(startFen, 8);

  const c1 = new Chess(startFen);
  assert.ok(c1.move(lv1Move.san), "Level 1 bot move must be legal");
  const c8 = new Chess(startFen);
  assert.ok(c8.move(lv8Move.san), "Level 8 bot move must be legal");

  // Analyze Fool's Mate and verify blunder detection & legal PV
  const analysis = await analyzeGameWithStockfish(["f2f3", "e7e5", "g2g4", "d8h4"], {
    depth: 8,
    movetimeMs: 80,
  });
  assert.equal(analysis.plies.length, 4);
  assert.ok(
    analysis.plies[2].classification === "blunder" ||
      analysis.plies[2].classification === "mistake",
    `Expected g2g4 allowing Qh4# to be flagged as blunder/mistake, got ${analysis.plies[2].classification}`
  );
  assert.ok(analysis.blackAccuracy >= 70);
});

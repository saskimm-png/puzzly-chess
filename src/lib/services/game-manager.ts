import crypto from "node:crypto";
import { Chess } from "chess.js";
import type { WebSocket } from "ws";
import { getDb } from "@/lib/db/sqlite";
import { updateGlicko2 } from "@/lib/chess/glicko2";
import { computeBotMove } from "@/lib/engine/stockfish";
import { addDailyActivityPoints, evaluateGameAchievements } from "./achievements";
import { recordTournamentGameResult, syncTournamentLifecycles } from "./tournaments";

export interface PublicGameState {
  id: string;
  fen: string;
  pgn: string;
  turn: "w" | "b";
  status: "active" | "completed" | "aborted";
  result: string;
  termination: string | null;
  winnerColor: "w" | "b" | "draw" | null;
  mode: string;
  category: string;
  timeControlLabel: string;
  initialMs: number;
  incrementMs: number;
  rated: boolean;
  isVsAi: boolean;
  aiLevel: number | null;
  whiteId: string | null;
  blackId: string | null;
  whiteName: string;
  blackName: string;
  whiteRatingBefore: number | null;
  whiteRatingAfter: number | null;
  blackRatingBefore: number | null;
  blackRatingAfter: number | null;
  whiteMsLeft: number;
  blackMsLeft: number;
  drawOfferBy: "w" | "b" | null;
  inCheck: boolean;
  moves: Array<{
    ply: number;
    uci: string;
    san: string;
    fenAfter: string;
    whiteMsLeft: number;
    blackMsLeft: number;
  }>;
  whiteConnected: boolean;
  blackConnected: boolean;
  tournamentId: string | null;
  roomPin: string | null;
}

interface ActiveGameInternal {
  id: string;
  chess: Chess;
  mode: string;
  category: string;
  timeControlLabel: string;
  initialMs: number;
  incrementMs: number;
  rated: boolean;
  isVsAi: boolean;
  aiLevel: number | null;
  aiColor: "w" | "b" | null;
  guestToken: string | null;
  whiteId: string | null;
  blackId: string | null;
  whiteName: string;
  blackName: string;
  whiteRatingBefore: number | null;
  whiteRatingAfter: number | null;
  blackRatingBefore: number | null;
  blackRatingAfter: number | null;
  whiteMsLeft: number;
  blackMsLeft: number;
  lastTickAt: number | null;
  drawOfferBy: "w" | "b" | null;
  status: "active" | "completed" | "aborted";
  result: string;
  termination: string | null;
  winnerColor: "w" | "b" | "draw" | null;
  moves: Array<{
    ply: number;
    uci: string;
    san: string;
    fenAfter: string;
    whiteMsLeft: number;
    blackMsLeft: number;
    thinkMs: number;
  }>;
  whiteDisconnectedAt: number | null;
  blackDisconnectedAt: number | null;
  tournamentId: string | null;
  roomPin: string | null;
  aiBusy: boolean;
  lock: Promise<void>;
}

export class GameManager {
  private games = new Map<string, ActiveGameInternal>();
  private gameSubscribers = new Map<string, Set<WebSocket>>();
  private userSockets = new Map<string, Set<WebSocket>>();
  private roomSubscribers = new Map<string, Set<WebSocket>>();
  private tickerStarted = false;

  public ensureTicker(): void {
    if (this.tickerStarted) return;
    this.tickerStarted = true;

    setInterval(() => {
      this.tickClocks();
    }, 500);

    setInterval(() => {
      this.runMatchmakingPass();
      this.cleanupExpiredRooms();
    }, 1500);

    setInterval(() => {
      try {
        syncTournamentLifecycles();
        this.spawnGamesForPendingTournamentPairings();
      } catch {
        // non-fatal background tick
      }
    }, 10_000);
  }

  // --- WebSocket Registration ---
  public registerUserSocket(userId: string, ws: WebSocket) {
    let set = this.userSockets.get(userId);
    if (!set) {
      set = new Set();
      this.userSockets.set(userId, set);
    }
    set.add(ws);
    // Clear disconnect timestamp on any active games for this user
    for (const g of this.games.values()) {
      if (g.status !== "active") continue;
      if (g.whiteId === userId) g.whiteDisconnectedAt = null;
      if (g.blackId === userId) g.blackDisconnectedAt = null;
    }
  }

  public unregisterSocket(ws: WebSocket, userId?: string) {
    if (userId) {
      const set = this.userSockets.get(userId);
      if (set) {
        set.delete(ws);
        if (set.size === 0) {
          this.userSockets.delete(userId);
          const now = Date.now();
          for (const g of this.games.values()) {
            if (g.status !== "active" || g.isVsAi) continue;
            if (g.whiteId === userId) g.whiteDisconnectedAt = now;
            if (g.blackId === userId) g.blackDisconnectedAt = now;
            this.broadcastGameState(g.id);
          }
        }
      }
    }
    for (const set of this.gameSubscribers.values()) set.delete(ws);
    for (const set of this.roomSubscribers.values()) set.delete(ws);
  }

  public subscribeGame(gameId: string, ws: WebSocket) {
    let set = this.gameSubscribers.get(gameId);
    if (!set) {
      set = new Set();
      this.gameSubscribers.set(gameId, set);
    }
    set.add(ws);
  }

  public subscribeRoom(pin: string, ws: WebSocket) {
    const cleanPin = pin.toUpperCase();
    let set = this.roomSubscribers.get(cleanPin);
    if (!set) {
      set = new Set();
      this.roomSubscribers.set(cleanPin, set);
    }
    set.add(ws);
  }

  public sendToUser(userId: string, payload: unknown) {
    const set = this.userSockets.get(userId);
    if (!set) return;
    const msg = JSON.stringify(payload);
    for (const ws of set) {
      if (ws.readyState === 1) ws.send(msg);
    }
  }

  public broadcastRoom(pin: string, payload: unknown) {
    const set = this.roomSubscribers.get(pin.toUpperCase());
    if (!set) return;
    const msg = JSON.stringify(payload);
    for (const ws of set) {
      if (ws.readyState === 1) ws.send(msg);
    }
  }

  private broadcastGameState(gameId: string) {
    const state = this.getPublicGameState(gameId);
    if (!state) return;
    const set = this.gameSubscribers.get(gameId);
    if (!set) return;
    const msg = JSON.stringify({ type: "game_state", game: state });
    for (const ws of set) {
      if (ws.readyState === 1) ws.send(msg);
    }
  }

  // --- Game Creation & Hydration ---
  public createGame(params: {
    mode: "quick" | "rated" | "casual" | "friend" | "tournament" | "ai";
    category: "bullet" | "blitz" | "rapid" | "custom";
    timeControlLabel: string;
    initialMs: number;
    incrementMs: number;
    rated: boolean;
    whiteId: string | null;
    blackId: string | null;
    whiteName?: string;
    blackName?: string;
    isVsAi?: boolean;
    aiLevel?: number | null;
    aiColor?: "w" | "b" | null;
    guestToken?: string | null;
    tournamentId?: string | null;
    roomPin?: string | null;
  }): PublicGameState {
    const db = getDb();
    const id = `gm_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;

    const getRating = (userId: string | null): number | null => {
      if (!userId) return null;
      const cat = params.category === "custom" ? "blitz" : params.category;
      const r = db
        .prepare("SELECT rating FROM ratings WHERE user_id = ? AND category = ?")
        .get(userId, cat) as { rating: number } | undefined;
      return r?.rating ?? 1200;
    };

    const getName = (userId: string | null, fallback: string): string => {
      if (!userId) return fallback;
      const p = db
        .prepare("SELECT username FROM profiles WHERE user_id = ?")
        .get(userId) as { username: string } | undefined;
      return p?.username ?? fallback;
    };

    const whiteRatingBefore = getRating(params.whiteId);
    const blackRatingBefore = getRating(params.blackId);
    const whiteName = params.whiteName || getName(params.whiteId, "White");
    const blackName = params.blackName || getName(params.blackId, "Black");
    const initialClock = params.initialMs > 0 ? params.initialMs : 0;

    db.prepare(
      `INSERT INTO games (
        id, white_id, black_id, white_name, black_name,
        is_vs_ai, ai_level, mode, category, time_control_label,
        initial_ms, increment_ms, rated, status, result,
        white_rating_before, black_rating_before, tournament_id, room_pin
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', '*', ?, ?, ?, ?)`
    ).run(
      id,
      params.whiteId,
      params.blackId,
      whiteName,
      blackName,
      params.isVsAi ? 1 : 0,
      params.aiLevel ?? null,
      params.mode,
      params.category,
      params.timeControlLabel,
      initialClock,
      params.incrementMs,
      params.rated ? 1 : 0,
      whiteRatingBefore,
      blackRatingBefore,
      params.tournamentId ?? null,
      params.roomPin ?? null
    );

    const game: ActiveGameInternal = {
      id,
      chess: new Chess(),
      mode: params.mode,
      category: params.category,
      timeControlLabel: params.timeControlLabel,
      initialMs: initialClock,
      incrementMs: params.incrementMs,
      rated: params.rated,
      isVsAi: Boolean(params.isVsAi),
      aiLevel: params.aiLevel ?? null,
      aiColor: params.aiColor ?? null,
      guestToken: params.guestToken ?? null,
      whiteId: params.whiteId,
      blackId: params.blackId,
      whiteName,
      blackName,
      whiteRatingBefore,
      whiteRatingAfter: null,
      blackRatingBefore,
      blackRatingAfter: null,
      whiteMsLeft: initialClock,
      blackMsLeft: initialClock,
      lastTickAt: null,
      drawOfferBy: null,
      status: "active",
      result: "*",
      termination: null,
      winnerColor: null,
      moves: [],
      whiteDisconnectedAt: null,
      blackDisconnectedAt: null,
      tournamentId: params.tournamentId ?? null,
      roomPin: params.roomPin ?? null,
      aiBusy: false,
      lock: Promise.resolve(),
    };

    this.games.set(id, game);

    // If AI plays White, make AI's opening move right away
    if (game.isVsAi && game.aiColor === "w" && game.aiLevel) {
      void this.triggerAiMove(id);
    }

    return this.toPublicState(game);
  }

  private hydrateGameFromDb(gameId: string): ActiveGameInternal | null {
    const existing = this.games.get(gameId);
    if (existing) return existing;

    const db = getDb();
    const row = db.prepare("SELECT * FROM games WHERE id = ?").get(gameId) as
      | Record<string, unknown>
      | undefined;
    if (!row) return null;

    const moveRows = db
      .prepare("SELECT * FROM game_moves WHERE game_id = ? ORDER BY ply ASC")
      .all(gameId) as Array<{
      ply: number;
      uci: string;
      san: string;
      fen_after: string;
      white_ms_left: number;
      black_ms_left: number;
      think_ms: number;
    }>;

    const chess = new Chess();
    const moves: ActiveGameInternal["moves"] = [];
    for (const m of moveRows) {
      try {
        chess.move({
          from: m.uci.slice(0, 2),
          to: m.uci.slice(2, 4),
          promotion: m.uci.length > 4 ? m.uci[4] : undefined,
        });
      } catch {
        // ignore corrupted replay fallback
      }
      moves.push({
        ply: m.ply,
        uci: m.uci,
        san: m.san,
        fenAfter: m.fen_after,
        whiteMsLeft: m.white_ms_left,
        blackMsLeft: m.black_ms_left,
        thinkMs: m.think_ms,
      });
    }

    const lastMove = moves[moves.length - 1];
    const initialMs = Number(row.initial_ms || 0);
    const isVsAi = Number(row.is_vs_ai) === 1;
    const aiColor = isVsAi ? (row.white_id === null && row.black_id !== null ? "w" : "b") : null;

    const hydrated: ActiveGameInternal = {
      id: String(row.id),
      chess,
      mode: String(row.mode),
      category: String(row.category),
      timeControlLabel: String(row.time_control_label),
      initialMs,
      incrementMs: Number(row.increment_ms || 0),
      rated: Number(row.rated) === 1,
      isVsAi,
      aiLevel: row.ai_level !== null ? Number(row.ai_level) : null,
      aiColor,
      guestToken: null,
      whiteId: row.white_id ? String(row.white_id) : null,
      blackId: row.black_id ? String(row.black_id) : null,
      whiteName: String(row.white_name),
      blackName: String(row.black_name),
      whiteRatingBefore:
        row.white_rating_before !== null ? Number(row.white_rating_before) : null,
      whiteRatingAfter:
        row.white_rating_after !== null ? Number(row.white_rating_after) : null,
      blackRatingBefore:
        row.black_rating_before !== null ? Number(row.black_rating_before) : null,
      blackRatingAfter:
        row.black_rating_after !== null ? Number(row.black_rating_after) : null,
      whiteMsLeft: lastMove ? lastMove.whiteMsLeft : initialMs,
      blackMsLeft: lastMove ? lastMove.blackMsLeft : initialMs,
      lastTickAt: row.status === "active" && moves.length > 0 ? Date.now() : null,
      drawOfferBy: null,
      status: row.status as ActiveGameInternal["status"],
      result: String(row.result),
      termination: row.termination ? String(row.termination) : null,
      winnerColor: (row.winner_color as ActiveGameInternal["winnerColor"]) ?? null,
      moves,
      whiteDisconnectedAt: null,
      blackDisconnectedAt: null,
      tournamentId: row.tournament_id ? String(row.tournament_id) : null,
      roomPin: row.room_pin ? String(row.room_pin) : null,
      aiBusy: false,
      lock: Promise.resolve(),
    };

    this.games.set(gameId, hydrated);
    return hydrated;
  }

  public getPublicGameState(gameId: string): PublicGameState | null {
    const g = this.hydrateGameFromDb(gameId);
    if (!g) return null;
    return this.toPublicState(g);
  }

  private toPublicState(g: ActiveGameInternal): PublicGameState {
    // Live clock projection without mutating state
    let wMs = g.whiteMsLeft;
    let bMs = g.blackMsLeft;
    if (g.status === "active" && g.initialMs > 0 && g.lastTickAt && g.moves.length >= 1) {
      const elapsed = Math.max(0, Date.now() - g.lastTickAt);
      if (g.chess.turn() === "w") wMs = Math.max(0, wMs - elapsed);
      else bMs = Math.max(0, bMs - elapsed);
    }

    return {
      id: g.id,
      fen: g.chess.fen(),
      pgn: g.chess.pgn(),
      turn: g.chess.turn(),
      status: g.status,
      result: g.result,
      termination: g.termination,
      winnerColor: g.winnerColor,
      mode: g.mode,
      category: g.category,
      timeControlLabel: g.timeControlLabel,
      initialMs: g.initialMs,
      incrementMs: g.incrementMs,
      rated: g.rated,
      isVsAi: g.isVsAi,
      aiLevel: g.aiLevel,
      whiteId: g.whiteId,
      blackId: g.blackId,
      whiteName: g.whiteName,
      blackName: g.blackName,
      whiteRatingBefore: g.whiteRatingBefore,
      whiteRatingAfter: g.whiteRatingAfter,
      blackRatingBefore: g.blackRatingBefore,
      blackRatingAfter: g.blackRatingAfter,
      whiteMsLeft: wMs,
      blackMsLeft: bMs,
      drawOfferBy: g.drawOfferBy,
      inCheck: g.chess.inCheck(),
      moves: g.moves.map((m) => ({
        ply: m.ply,
        uci: m.uci,
        san: m.san,
        fenAfter: m.fenAfter,
        whiteMsLeft: m.whiteMsLeft,
        blackMsLeft: m.blackMsLeft,
      })),
      whiteConnected: g.whiteDisconnectedAt === null,
      blackConnected: g.blackDisconnectedAt === null,
      tournamentId: g.tournamentId,
      roomPin: g.roomPin,
    };
  }

  private withGameLock<T>(g: ActiveGameInternal, fn: () => Promise<T> | T): Promise<T> {
    const next = g.lock.then(fn, fn);
    g.lock = next.then(
      () => undefined,
      () => undefined
    );
    return next;
  }

  private authorizeActorColor(
    g: ActiveGameInternal,
    actorId: string | null,
    guestToken?: string | null
  ): "w" | "b" | null {
    if (g.isVsAi) {
      const humanColor = g.aiColor === "w" ? "b" : "w";
      const expectedUserId = humanColor === "w" ? g.whiteId : g.blackId;
      if (expectedUserId && actorId === expectedUserId) return humanColor;
      if (!expectedUserId && (!g.guestToken || guestToken === g.guestToken)) {
        return humanColor;
      }
      return null;
    }
    if (!actorId) return null;
    if (g.whiteId === actorId) return "w";
    if (g.blackId === actorId) return "b";
    return null;
  }

  public async makeMove(params: {
    gameId: string;
    actorId: string | null;
    guestToken?: string | null;
    from: string;
    to: string;
    promotion?: string;
  }): Promise<{ ok: boolean; error?: string; game?: PublicGameState }> {
    const g = this.hydrateGameFromDb(params.gameId);
    if (!g) return { ok: false, error: "GAME_NOT_FOUND" };

    return this.withGameLock(g, async () => {
      if (g.status !== "active") return { ok: false, error: "GAME_FINISHED" };

      const actorColor = this.authorizeActorColor(g, params.actorId, params.guestToken);
      if (!actorColor) return { ok: false, error: "FORBIDDEN" };
      if (g.chess.turn() !== actorColor) return { ok: false, error: "NOT_YOUR_TURN" };

      const now = Date.now();
      let thinkMs = 0;
      if (g.initialMs > 0 && g.lastTickAt && g.moves.length >= 1) {
        thinkMs = Math.max(0, now - g.lastTickAt);
        if (actorColor === "w") g.whiteMsLeft = Math.max(0, g.whiteMsLeft - thinkMs);
        else g.blackMsLeft = Math.max(0, g.blackMsLeft - thinkMs);

        if (
          (actorColor === "w" && g.whiteMsLeft <= 0) ||
          (actorColor === "b" && g.blackMsLeft <= 0)
        ) {
          this.finalizeGame(g, actorColor === "w" ? "0-1" : "1-0", "timeout", actorColor === "w" ? "b" : "w");
          this.broadcastGameState(g.id);
          return { ok: false, error: "TIMEOUT", game: this.toPublicState(g) };
        }
      }

      let moveObj;
      try {
        moveObj = g.chess.move({
          from: params.from,
          to: params.to,
          promotion: params.promotion || "q",
        });
      } catch {
        moveObj = null;
      }

      if (!moveObj) return { ok: false, error: "ILLEGAL_MOVE" };

      if (g.initialMs > 0 && g.moves.length >= 1) {
        if (actorColor === "w") g.whiteMsLeft += g.incrementMs;
        else g.blackMsLeft += g.incrementMs;
      }

      g.lastTickAt = now;
      g.drawOfferBy = null;

      const uci = `${moveObj.from}${moveObj.to}${moveObj.promotion || ""}`;
      const ply = g.moves.length + 1;
      const fenAfter = g.chess.fen();

      g.moves.push({
        ply,
        uci,
        san: moveObj.san,
        fenAfter,
        whiteMsLeft: g.whiteMsLeft,
        blackMsLeft: g.blackMsLeft,
        thinkMs,
      });

      const db = getDb();
      db.prepare(
        `INSERT INTO game_moves (id, game_id, ply, uci, san, fen_after, white_ms_left, black_ms_left, think_ms)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        `mv_${crypto.randomUUID()}`,
        g.id,
        ply,
        uci,
        moveObj.san,
        fenAfter,
        g.whiteMsLeft,
        g.blackMsLeft,
        thinkMs
      );

      db.prepare("UPDATE games SET move_count = ?, final_fen = ?, pgn = ? WHERE id = ?").run(
        ply,
        fenAfter,
        g.chess.pgn(),
        g.id
      );

      this.checkAndApplyChessOutcome(g);
      this.broadcastGameState(g.id);

      if (g.status === "active" && g.isVsAi && g.chess.turn() === g.aiColor) {
        void this.triggerAiMove(g.id);
      }

      return { ok: true, game: this.toPublicState(g) };
    });
  }

  private async triggerAiMove(gameId: string): Promise<void> {
    const g = this.games.get(gameId);
    if (!g || g.status !== "active" || !g.isVsAi || !g.aiLevel || g.aiBusy) return;
    g.aiBusy = true;
    try {
      const fen = g.chess.fen();
      const started = Date.now();
      const botRes = await computeBotMove(fen, g.aiLevel);
      const elapsed = Date.now() - started;

      await this.withGameLock(g, async () => {
        if (g.status !== "active" || g.chess.turn() !== g.aiColor) return;
        const moveObj = g.chess.move({
          from: botRes.uci.slice(0, 2),
          to: botRes.uci.slice(2, 4),
          promotion: botRes.uci.length > 4 ? botRes.uci[4] : undefined,
        });
        if (!moveObj) return;

        if (g.initialMs > 0 && g.moves.length >= 1) {
          if (g.aiColor === "w") {
            g.whiteMsLeft = Math.max(1000, g.whiteMsLeft - Math.min(elapsed, 2500)) + g.incrementMs;
          } else {
            g.blackMsLeft = Math.max(1000, g.blackMsLeft - Math.min(elapsed, 2500)) + g.incrementMs;
          }
        }
        g.lastTickAt = Date.now();
        const ply = g.moves.length + 1;
        const fenAfter = g.chess.fen();

        g.moves.push({
          ply,
          uci: botRes.uci,
          san: moveObj.san,
          fenAfter,
          whiteMsLeft: g.whiteMsLeft,
          blackMsLeft: g.blackMsLeft,
          thinkMs: elapsed,
        });

        const db = getDb();
        db.prepare(
          `INSERT INTO game_moves (id, game_id, ply, uci, san, fen_after, white_ms_left, black_ms_left, think_ms)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          `mv_${crypto.randomUUID()}`,
          g.id,
          ply,
          botRes.uci,
          moveObj.san,
          fenAfter,
          g.whiteMsLeft,
          g.blackMsLeft,
          elapsed
        );
        db.prepare("UPDATE games SET move_count = ?, final_fen = ?, pgn = ? WHERE id = ?").run(
          ply,
          fenAfter,
          g.chess.pgn(),
          g.id
        );

        this.checkAndApplyChessOutcome(g);
        this.broadcastGameState(g.id);
      });
    } finally {
      g.aiBusy = false;
    }
  }

  private checkAndApplyChessOutcome(g: ActiveGameInternal): void {
    if (g.chess.isCheckmate()) {
      const winner = g.chess.turn() === "w" ? "b" : "w";
      const result = winner === "w" ? "1-0" : "0-1";
      this.finalizeGame(g, result, "checkmate", winner);
    } else if (g.chess.isStalemate()) {
      this.finalizeGame(g, "1/2-1/2", "stalemate", "draw");
    } else if (g.chess.isThreefoldRepetition()) {
      this.finalizeGame(g, "1/2-1/2", "repetition", "draw");
    } else if (g.chess.isInsufficientMaterial()) {
      this.finalizeGame(g, "1/2-1/2", "insufficient", "draw");
    } else if (g.chess.isDraw()) {
      this.finalizeGame(g, "1/2-1/2", "fifty_move", "draw");
    }
  }

  public async resignGame(gameId: string, actorId: string | null, guestToken?: string | null) {
    const g = this.hydrateGameFromDb(gameId);
    if (!g) return { ok: false, error: "GAME_NOT_FOUND" };
    return this.withGameLock(g, () => {
      if (g.status !== "active") return { ok: false, error: "GAME_FINISHED" };
      const color = this.authorizeActorColor(g, actorId, guestToken);
      if (!color) return { ok: false, error: "FORBIDDEN" };

      // Before move 2 in online games, treat as abort if <2 moves played? No, explicit resignation is resignation.
      const winner = color === "w" ? "b" : "w";
      const result = winner === "w" ? "1-0" : "0-1";
      this.finalizeGame(g, result, "resignation", winner);
      this.broadcastGameState(g.id);
      return { ok: true, game: this.toPublicState(g) };
    });
  }

  public async offerDraw(gameId: string, actorId: string | null, guestToken?: string | null) {
    const g = this.hydrateGameFromDb(gameId);
    if (!g) return { ok: false, error: "GAME_NOT_FOUND" };
    return this.withGameLock(g, () => {
      if (g.status !== "active") return { ok: false, error: "GAME_FINISHED" };
      const color = this.authorizeActorColor(g, actorId, guestToken);
      if (!color) return { ok: false, error: "FORBIDDEN" };
      if (g.isVsAi) {
        // AI declines unless 50-move / drawish
        return { ok: true, declinedByAi: true, game: this.toPublicState(g) };
      }
      g.drawOfferBy = color;
      this.broadcastGameState(g.id);
      return { ok: true, game: this.toPublicState(g) };
    });
  }

  public async respondDraw(
    gameId: string,
    actorId: string | null,
    accept: boolean,
    guestToken?: string | null
  ) {
    const g = this.hydrateGameFromDb(gameId);
    if (!g) return { ok: false, error: "GAME_NOT_FOUND" };
    return this.withGameLock(g, () => {
      if (g.status !== "active") return { ok: false, error: "GAME_FINISHED" };
      const color = this.authorizeActorColor(g, actorId, guestToken);
      if (!color) return { ok: false, error: "FORBIDDEN" };
      if (!g.drawOfferBy || g.drawOfferBy === color) {
        return { ok: false, error: "NO_DRAW_OFFER" };
      }
      if (accept) {
        this.finalizeGame(g, "1/2-1/2", "agreement", "draw");
      } else {
        g.drawOfferBy = null;
      }
      this.broadcastGameState(g.id);
      return { ok: true, game: this.toPublicState(g) };
    });
  }

  private finalizeGame(
    g: ActiveGameInternal,
    result: "1-0" | "0-1" | "1/2-1/2",
    termination: string,
    winnerColor: "w" | "b" | "draw"
  ): void {
    if (g.status !== "active") return;
    g.status = "completed";
    g.result = result;
    g.termination = termination;
    g.winnerColor = winnerColor;
    g.drawOfferBy = null;

    const db = getDb();
    const pgnWithResult = `${g.chess.pgn()}\n`.trim() || `*`;

    // Update Glicko-2 ratings for rated human-vs-human games with >=2 moves
    let wAfter = g.whiteRatingBefore;
    let bAfter = g.blackRatingBefore;
    const ratingCategory = g.category === "custom" ? "blitz" : g.category;

    if (
      g.rated &&
      !g.isVsAi &&
      g.whiteId &&
      g.blackId &&
      g.moves.length >= 2 &&
      (ratingCategory === "bullet" || ratingCategory === "blitz" || ratingCategory === "rapid")
    ) {
      const wRow = db
        .prepare("SELECT * FROM ratings WHERE user_id = ? AND category = ?")
        .get(g.whiteId, ratingCategory) as
        | { rating: number; rd: number; volatility: number; peak_rating: number; current_streak: number; longest_streak: number }
        | undefined;
      const bRow = db
        .prepare("SELECT * FROM ratings WHERE user_id = ? AND category = ?")
        .get(g.blackId, ratingCategory) as
        | { rating: number; rd: number; volatility: number; peak_rating: number; current_streak: number; longest_streak: number }
        | undefined;

      if (wRow && bRow) {
        const wScore: 0 | 0.5 | 1 = result === "1-0" ? 1 : result === "0-1" ? 0 : 0.5;
        const bScore: 0 | 0.5 | 1 = result === "0-1" ? 1 : result === "1-0" ? 0 : 0.5;

        const wNew = updateGlicko2(
          { rating: wRow.rating, rd: wRow.rd, volatility: wRow.volatility },
          [{ opponent: { rating: bRow.rating, rd: bRow.rd, volatility: bRow.volatility }, score: wScore }]
        );
        const bNew = updateGlicko2(
          { rating: bRow.rating, rd: bRow.rd, volatility: bRow.volatility },
          [{ opponent: { rating: wRow.rating, rd: wRow.rd, volatility: wRow.volatility }, score: bScore }]
        );

        wAfter = wNew.rating;
        bAfter = bNew.rating;

        const applyPlayerRatingUpdate = (
          userId: string,
          oldRow: typeof wRow,
          newGlicko: typeof wNew,
          outcome: "win" | "loss" | "draw"
        ) => {
          const streak = outcome === "win" ? oldRow.current_streak + 1 : 0;
          const longest = Math.max(oldRow.longest_streak, streak);
          const peak = Math.max(oldRow.peak_rating, newGlicko.rating);
          db.prepare(
            `UPDATE ratings SET
              rating = ?, rd = ?, volatility = ?, peak_rating = ?,
              games_played = games_played + 1,
              wins = wins + ?, losses = losses + ?, draws = draws + ?,
              current_streak = ?, longest_streak = ?, updated_at = datetime('now')
             WHERE user_id = ? AND category = ?`
          ).run(
            newGlicko.rating,
            newGlicko.rd,
            newGlicko.volatility,
            peak,
            outcome === "win" ? 1 : 0,
            outcome === "loss" ? 1 : 0,
            outcome === "draw" ? 1 : 0,
            streak,
            longest,
            userId,
            ratingCategory
          );
          db.prepare(
            `INSERT INTO rating_history (id, user_id, category, rating, game_id)
             VALUES (?, ?, ?, ?, ?)`
          ).run(`rh_${crypto.randomUUID()}`, userId, ratingCategory, newGlicko.rating, g.id);
        };

        applyPlayerRatingUpdate(
          g.whiteId,
          wRow,
          wNew,
          wScore === 1 ? "win" : wScore === 0 ? "loss" : "draw"
        );
        applyPlayerRatingUpdate(
          g.blackId,
          bRow,
          bNew,
          bScore === 1 ? "win" : bScore === 0 ? "loss" : "draw"
        );
      }
    }

    g.whiteRatingAfter = wAfter;
    g.blackRatingAfter = bAfter;

    db.prepare(
      `UPDATE games SET
        status = 'completed', result = ?, termination = ?, winner_color = ?,
        pgn = ?, final_fen = ?,
        white_rating_after = ?, black_rating_after = ?,
        ended_at = datetime('now')
       WHERE id = ?`
    ).run(
      result,
      termination,
      winnerColor,
      pgnWithResult,
      g.chess.fen(),
      wAfter,
      bAfter,
      g.id
    );

    if (g.roomPin) {
      db.prepare("UPDATE private_rooms SET status = 'completed' WHERE pin = ?").run(g.roomPin);
    }

    // Activity points + achievements for registered players
    if (g.whiteId) {
      const won = winnerColor === "w";
      addDailyActivityPoints(g.whiteId, won ? 15 : winnerColor === "draw" ? 8 : 5, { games: 1 });
      evaluateGameAchievements(g.whiteId, termination, won);
    }
    if (g.blackId) {
      const won = winnerColor === "b";
      addDailyActivityPoints(g.blackId, won ? 15 : winnerColor === "draw" ? 8 : 5, { games: 1 });
      evaluateGameAchievements(g.blackId, termination, won);
    }

    if (g.tournamentId) {
      recordTournamentGameResult(g.tournamentId, g.id, result);
    }

    // Fair-play heuristic check (non-punitive flag for admin review)
    if (g.rated && !g.isVsAi && g.moves.length >= 24) {
      this.checkFairPlayTelemetry(g);
    }
  }

  private checkFairPlayTelemetry(g: ActiveGameInternal): void {
    const checkColor = (color: "w" | "b", userId: string | null) => {
      if (!userId) return;
      const times = g.moves
        .filter((_, idx) => (color === "w" ? idx % 2 === 0 : idx % 2 === 1))
        .map((m) => m.thinkMs)
        .filter((t) => t > 0);
      if (times.length < 12) return;
      const mean = times.reduce((a, b) => a + b, 0) / times.length;
      const variance = times.reduce((s, t) => s + Math.pow(t - mean, 2), 0) / times.length;
      const stdDev = Math.sqrt(variance);
      // Robotic ultra-consistent cadence (e.g. fixed-delay bot script: mean > 1500ms with <120ms stdDev)
      if (mean > 1500 && stdDev < 120) {
        const db = getDb();
        db.prepare(
          `INSERT INTO reports (id, reporter_id, reported_user_id, game_id, reason, details, fair_play_metrics_json, status)
           VALUES (?, NULL, ?, ?, 'automated_fair_play_signal', ?, ?, 'open')`
        ).run(
          `rep_${crypto.randomUUID()}`,
          userId,
          g.id,
          "Unusually uniform move timing cadence detected across 12+ moves (requires human admin review).",
          JSON.stringify({ meanThinkMs: Math.round(mean), stdDevMs: Math.round(stdDev), moveCount: times.length })
        );
      }
    };
    checkColor("w", g.whiteId);
    checkColor("b", g.blackId);
  }

  private tickClocks(): void {
    const now = Date.now();
    for (const g of this.games.values()) {
      if (g.status !== "active") continue;

      // Check reconnection grace timeout (45 seconds)
      if (!g.isVsAi) {
        if (g.whiteDisconnectedAt && now - g.whiteDisconnectedAt > 45_000 && !g.blackDisconnectedAt) {
          void this.withGameLock(g, () => {
            this.finalizeGame(g, "0-1", "abandoned", "b");
            this.broadcastGameState(g.id);
          });
          continue;
        }
        if (g.blackDisconnectedAt && now - g.blackDisconnectedAt > 45_000 && !g.whiteDisconnectedAt) {
          void this.withGameLock(g, () => {
            this.finalizeGame(g, "1-0", "abandoned", "w");
            this.broadcastGameState(g.id);
          });
          continue;
        }
      }

      if (g.initialMs > 0 && g.lastTickAt && g.moves.length >= 1) {
        const elapsed = now - g.lastTickAt;
        const turn = g.chess.turn();
        const remaining = turn === "w" ? g.whiteMsLeft - elapsed : g.blackMsLeft - elapsed;
        if (remaining <= 0) {
          void this.withGameLock(g, () => {
            if (g.status !== "active") return;
            if (turn === "w") g.whiteMsLeft = 0;
            else g.blackMsLeft = 0;
            const winner = turn === "w" ? "b" : "w";
            const result = winner === "w" ? "1-0" : "0-1";
            this.finalizeGame(g, result, "timeout", winner);
            this.broadcastGameState(g.id);
          });
        }
      }
    }
  }

  public runMatchmakingPass(): void {
    const db = getDb();
    const queue = db
      .prepare("SELECT * FROM matchmaking_queue ORDER BY joined_at ASC")
      .all() as Array<{
      id: string;
      user_id: string;
      category: "bullet" | "blitz" | "rapid";
      time_control_label: string;
      initial_ms: number;
      increment_ms: number;
      rated: number;
      rating: number;
      joined_at: string;
    }>;

    if (queue.length < 2) return;
    const matched = new Set<string>();
    const now = Date.now();

    for (let i = 0; i < queue.length; i++) {
      const a = queue[i];
      if (matched.has(a.user_id)) continue;

      const waitSecA = Math.max(0, (now - new Date(a.joined_at + "Z").getTime()) / 1000);
      const rangeA = Math.min(600, 100 + Math.floor(waitSecA / 5) * 50);

      for (let j = i + 1; j < queue.length; j++) {
        const b = queue[j];
        if (matched.has(b.user_id)) continue;
        if (a.time_control_label !== b.time_control_label || a.rated !== b.rated) continue;

        const waitSecB = Math.max(0, (now - new Date(b.joined_at + "Z").getTime()) / 1000);
        const rangeB = Math.min(600, 100 + Math.floor(waitSecB / 5) * 50);
        const allowedDiff = Math.max(rangeA, rangeB);

        if (Math.abs(a.rating - b.rating) <= allowedDiff) {
          matched.add(a.user_id);
          matched.add(b.user_id);

          db.prepare("DELETE FROM matchmaking_queue WHERE user_id IN (?, ?)").run(
            a.user_id,
            b.user_id
          );

          const swap = Math.random() < 0.5;
          const whiteId = swap ? b.user_id : a.user_id;
          const blackId = swap ? a.user_id : b.user_id;

          const game = this.createGame({
            mode: a.rated === 1 ? "rated" : "casual",
            category: a.category,
            timeControlLabel: a.time_control_label,
            initialMs: a.initial_ms,
            incrementMs: a.increment_ms,
            rated: a.rated === 1,
            whiteId,
            blackId,
          });

          this.sendToUser(whiteId, { type: "match_found", gameId: game.id });
          this.sendToUser(blackId, { type: "match_found", gameId: game.id });
          break;
        }
      }
    }
  }

  public cleanupExpiredRooms(): void {
    const db = getDb();
    const nowIso = new Date().toISOString();
    const expired = db
      .prepare(
        "SELECT pin FROM private_rooms WHERE status = 'waiting' AND expires_at <= ?"
      )
      .all(nowIso) as Array<{ pin: string }>;

    if (expired.length > 0) {
      db.prepare(
        "UPDATE private_rooms SET status = 'expired' WHERE status = 'waiting' AND expires_at <= ?"
      ).run(nowIso);
      for (const r of expired) {
        this.broadcastRoom(r.pin, { type: "room_expired", pin: r.pin });
      }
    }
  }

  public spawnGamesForPendingTournamentPairings(): void {
    const db = getDb();
    const pending = db
      .prepare(
        `SELECT tp.id, tp.tournament_id, tp.white_id, tp.black_id,
                t.category, t.time_control_label, t.initial_ms, t.increment_ms, t.rated
         FROM tournament_pairings tp
         JOIN tournaments t ON t.id = tp.tournament_id
         WHERE tp.status = 'pending' AND tp.black_id IS NOT NULL`
      )
      .all() as Array<{
      id: string;
      tournament_id: string;
      white_id: string;
      black_id: string;
      category: "bullet" | "blitz" | "rapid";
      time_control_label: string;
      initial_ms: number;
      increment_ms: number;
      rated: number;
    }>;

    for (const p of pending) {
      const game = this.createGame({
        mode: "tournament",
        category: p.category,
        timeControlLabel: p.time_control_label,
        initialMs: p.initial_ms,
        incrementMs: p.increment_ms,
        rated: p.rated === 1,
        whiteId: p.white_id,
        blackId: p.black_id,
        tournamentId: p.tournament_id,
      });
      db.prepare(
        "UPDATE tournament_pairings SET game_id = ?, status = 'active' WHERE id = ?"
      ).run(game.id, p.id);

      this.sendToUser(p.white_id, { type: "tournament_match", gameId: game.id, tournamentId: p.tournament_id });
      this.sendToUser(p.black_id, { type: "tournament_match", gameId: game.id, tournamentId: p.tournament_id });
    }
  }
}

const globalForManager = globalThis as unknown as { __puzzlyGameManager?: GameManager };
export const gameManager =
  globalForManager.__puzzlyGameManager ?? (globalForManager.__puzzlyGameManager = new GameManager());

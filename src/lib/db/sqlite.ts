import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

const globalForDb = globalThis as unknown as {
  __puzzlySqlite?: DatabaseSync;
};

export function getDbPath(): string {
  if (process.env.PUZZLY_DB_PATH) return process.env.PUZZLY_DB_PATH;
  if (process.env.SQLITE_PATH) return process.env.SQLITE_PATH;
  return path.join(process.cwd(), "data", "puzzly.db");
}

function initSchema(db: DatabaseSync) {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT,
      role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'moderator', 'admin')),
      email_verified INTEGER NOT NULL DEFAULT 0,
      verification_token TEXT,
      reset_token TEXT,
      reset_expires_at TEXT,
      google_id TEXT UNIQUE,
      is_banned INTEGER NOT NULL DEFAULT 0,
      ban_reason TEXT,
      preferred_language TEXT NOT NULL DEFAULT 'tr' CHECK (preferred_language IN ('tr', 'en')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS profiles (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      username TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      avatar_url TEXT NOT NULL DEFAULT 'knight-violet',
      bio TEXT NOT NULL DEFAULT '',
      country TEXT NOT NULL DEFAULT 'TR',
      is_public INTEGER NOT NULL DEFAULT 1,
      board_theme TEXT NOT NULL DEFAULT 'midnight',
      piece_set TEXT NOT NULL DEFAULT 'classic',
      sound_enabled INTEGER NOT NULL DEFAULT 1,
      premove_enabled INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_profiles_username_lower ON profiles(LOWER(username));

    CREATE TABLE IF NOT EXISTS ratings (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      category TEXT NOT NULL CHECK (category IN ('bullet', 'blitz', 'rapid', 'puzzle')),
      rating INTEGER NOT NULL DEFAULT 1200,
      rd REAL NOT NULL DEFAULT 350.0,
      volatility REAL NOT NULL DEFAULT 0.06,
      peak_rating INTEGER NOT NULL DEFAULT 1200,
      games_played INTEGER NOT NULL DEFAULT 0,
      wins INTEGER NOT NULL DEFAULT 0,
      losses INTEGER NOT NULL DEFAULT 0,
      draws INTEGER NOT NULL DEFAULT 0,
      current_streak INTEGER NOT NULL DEFAULT 0,
      longest_streak INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, category)
    );
    CREATE INDEX IF NOT EXISTS idx_ratings_cat_rating ON ratings(category, rating DESC);

    CREATE TABLE IF NOT EXISTS rating_history (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      category TEXT NOT NULL,
      rating INTEGER NOT NULL,
      game_id TEXT,
      recorded_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_rating_history_user ON rating_history(user_id, category, recorded_at);

    CREATE TABLE IF NOT EXISTS games (
      id TEXT PRIMARY KEY,
      white_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      black_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      white_name TEXT NOT NULL DEFAULT 'White',
      black_name TEXT NOT NULL DEFAULT 'Black',
      is_vs_ai INTEGER NOT NULL DEFAULT 0,
      ai_level INTEGER,
      mode TEXT NOT NULL CHECK (mode IN ('quick', 'rated', 'casual', 'friend', 'tournament', 'ai')),
      category TEXT NOT NULL CHECK (category IN ('bullet', 'blitz', 'rapid', 'custom')),
      time_control_label TEXT NOT NULL,
      initial_ms INTEGER NOT NULL,
      increment_ms INTEGER NOT NULL,
      rated INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'aborted')),
      result TEXT NOT NULL DEFAULT '*',
      termination TEXT,
      winner_color TEXT,
      pgn TEXT NOT NULL DEFAULT '',
      final_fen TEXT NOT NULL DEFAULT 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      white_rating_before INTEGER,
      white_rating_after INTEGER,
      black_rating_before INTEGER,
      black_rating_after INTEGER,
      tournament_id TEXT,
      room_pin TEXT,
      move_count INTEGER NOT NULL DEFAULT 0,
      started_at TEXT NOT NULL DEFAULT (datetime('now')),
      ended_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_games_white ON games(white_id, started_at DESC);
    CREATE INDEX IF NOT EXISTS idx_games_black ON games(black_id, started_at DESC);
    CREATE INDEX IF NOT EXISTS idx_games_status ON games(status);

    CREATE TABLE IF NOT EXISTS game_moves (
      id TEXT PRIMARY KEY,
      game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
      ply INTEGER NOT NULL,
      uci TEXT NOT NULL,
      san TEXT NOT NULL,
      fen_after TEXT NOT NULL,
      white_ms_left INTEGER NOT NULL,
      black_ms_left INTEGER NOT NULL,
      think_ms INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (game_id, ply)
    );
    CREATE INDEX IF NOT EXISTS idx_game_moves_game_ply ON game_moves(game_id, ply);

    CREATE TABLE IF NOT EXISTS private_rooms (
      id TEXT PRIMARY KEY,
      pin TEXT NOT NULL UNIQUE,
      creator_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      guest_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      creator_color_pref TEXT NOT NULL DEFAULT 'random' CHECK (creator_color_pref IN ('w', 'b', 'random')),
      creator_ready INTEGER NOT NULL DEFAULT 1,
      guest_ready INTEGER NOT NULL DEFAULT 0,
      time_control_label TEXT NOT NULL DEFAULT '5+0',
      initial_ms INTEGER NOT NULL DEFAULT 300000,
      increment_ms INTEGER NOT NULL DEFAULT 0,
      rated INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'active', 'completed', 'expired')),
      game_id TEXT REFERENCES games(id) ON DELETE SET NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_private_rooms_pin ON private_rooms(pin);

    CREATE TABLE IF NOT EXISTS matchmaking_queue (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      category TEXT NOT NULL,
      time_control_label TEXT NOT NULL,
      initial_ms INTEGER NOT NULL,
      increment_ms INTEGER NOT NULL,
      rated INTEGER NOT NULL DEFAULT 1,
      rating INTEGER NOT NULL,
      joined_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS friendships (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      friend_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (user_id, friend_id)
    );

    CREATE TABLE IF NOT EXISTS tournaments (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      title_tr TEXT NOT NULL,
      title_en TEXT NOT NULL,
      description_tr TEXT NOT NULL,
      description_en TEXT NOT NULL,
      format TEXT NOT NULL CHECK (format IN ('arena', 'swiss')),
      category TEXT NOT NULL,
      time_control_label TEXT NOT NULL,
      initial_ms INTEGER NOT NULL,
      increment_ms INTEGER NOT NULL,
      rated INTEGER NOT NULL DEFAULT 1,
      max_players INTEGER NOT NULL DEFAULT 64,
      rounds_total INTEGER NOT NULL DEFAULT 5,
      current_round INTEGER NOT NULL DEFAULT 0,
      duration_minutes INTEGER NOT NULL DEFAULT 45,
      status TEXT NOT NULL DEFAULT 'upcoming' CHECK (status IN ('upcoming', 'live', 'completed', 'cancelled')),
      starts_at TEXT NOT NULL,
      ends_at TEXT,
      is_daily_recurring INTEGER NOT NULL DEFAULT 0,
      schedule_cron TEXT,
      timezone TEXT NOT NULL DEFAULT 'Europe/Istanbul',
      created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS tournament_registrations (
      id TEXT PRIMARY KEY,
      tournament_id TEXT NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      score REAL NOT NULL DEFAULT 0,
      tiebreak REAL NOT NULL DEFAULT 0,
      games_played INTEGER NOT NULL DEFAULT 0,
      wins INTEGER NOT NULL DEFAULT 0,
      draws INTEGER NOT NULL DEFAULT 0,
      losses INTEGER NOT NULL DEFAULT 0,
      streak INTEGER NOT NULL DEFAULT 0,
      withdrawn INTEGER NOT NULL DEFAULT 0,
      registered_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (tournament_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS tournament_pairings (
      id TEXT PRIMARY KEY,
      tournament_id TEXT NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
      round_number INTEGER NOT NULL,
      white_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      black_id TEXT REFERENCES users(id) ON DELETE CASCADE,
      game_id TEXT REFERENCES games(id) ON DELETE SET NULL,
      result TEXT NOT NULL DEFAULT '*',
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'completed')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS puzzles (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      title_tr TEXT NOT NULL,
      title_en TEXT NOT NULL,
      fen TEXT NOT NULL,
      moves_uci_json TEXT NOT NULL,
      rating INTEGER NOT NULL DEFAULT 1200,
      theme TEXT NOT NULL,
      difficulty TEXT NOT NULL CHECK (difficulty IN ('beginner', 'intermediate', 'advanced', 'master')),
      explanation_tr TEXT NOT NULL,
      explanation_en TEXT NOT NULL,
      is_daily_date TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS puzzle_attempts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      puzzle_id TEXT NOT NULL REFERENCES puzzles(id) ON DELETE CASCADE,
      solved INTEGER NOT NULL,
      attempts_count INTEGER NOT NULL DEFAULT 1,
      solve_ms INTEGER NOT NULL DEFAULT 0,
      rating_before INTEGER NOT NULL,
      rating_after INTEGER NOT NULL,
      attempted_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS lessons (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      section TEXT NOT NULL CHECK (section IN ('beginner', 'tactics', 'openings', 'endgames')),
      order_index INTEGER NOT NULL DEFAULT 0,
      difficulty TEXT NOT NULL CHECK (difficulty IN ('beginner', 'intermediate', 'advanced')),
      title_tr TEXT NOT NULL,
      title_en TEXT NOT NULL,
      summary_tr TEXT NOT NULL,
      summary_en TEXT NOT NULL,
      steps_json TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS lesson_progress (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
      completed INTEGER NOT NULL DEFAULT 0,
      current_step INTEGER NOT NULL DEFAULT 0,
      completed_at TEXT,
      PRIMARY KEY (user_id, lesson_id)
    );

    CREATE TABLE IF NOT EXISTS achievements (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      name_tr TEXT NOT NULL,
      name_en TEXT NOT NULL,
      description_tr TEXT NOT NULL,
      description_en TEXT NOT NULL,
      icon TEXT NOT NULL,
      category TEXT NOT NULL,
      threshold INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS user_achievements (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      achievement_id TEXT NOT NULL REFERENCES achievements(id) ON DELETE CASCADE,
      earned_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, achievement_id)
    );

    CREATE TABLE IF NOT EXISTS game_analyses (
      id TEXT PRIMARY KEY,
      game_id TEXT NOT NULL UNIQUE REFERENCES games(id) ON DELETE CASCADE,
      white_accuracy REAL NOT NULL DEFAULT 0,
      black_accuracy REAL NOT NULL DEFAULT 0,
      summary_tr TEXT NOT NULL,
      summary_en TEXT NOT NULL,
      plies_json TEXT NOT NULL,
      engine_version TEXT NOT NULL DEFAULT 'Stockfish 17',
      ai_provider TEXT NOT NULL DEFAULT 'stockfish',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS articles (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      category TEXT NOT NULL,
      title_tr TEXT NOT NULL,
      title_en TEXT NOT NULL,
      excerpt_tr TEXT NOT NULL,
      excerpt_en TEXT NOT NULL,
      content_tr TEXT NOT NULL,
      content_en TEXT NOT NULL,
      seo_title_tr TEXT NOT NULL,
      seo_title_en TEXT NOT NULL,
      seo_desc_tr TEXT NOT NULL,
      seo_desc_en TEXT NOT NULL,
      published INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      title_tr TEXT NOT NULL,
      title_en TEXT NOT NULL,
      body_tr TEXT NOT NULL,
      body_en TEXT NOT NULL,
      link TEXT,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read, created_at DESC);

    CREATE TABLE IF NOT EXISTS reports (
      id TEXT PRIMARY KEY,
      reporter_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      reported_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      game_id TEXT REFERENCES games(id) ON DELETE SET NULL,
      reason TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT '',
      fair_play_metrics_json TEXT,
      status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'dismissed', 'actioned')),
      reviewed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      resolution_note TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      reviewed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT,
      metadata_json TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS daily_activity_points (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      activity_date TEXT NOT NULL,
      points INTEGER NOT NULL DEFAULT 0,
      games_played INTEGER NOT NULL DEFAULT 0,
      puzzles_solved INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, activity_date)
    );
    CREATE INDEX IF NOT EXISTS idx_daily_activity_date ON daily_activity_points(activity_date, points DESC);
  `);
}

export function getDb(): DatabaseSync {
  if (!globalForDb.__puzzlySqlite) {
    const dbPath = getDbPath();
    if (dbPath !== ":memory:") {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    const db = new DatabaseSync(dbPath);
    initSchema(db);
    globalForDb.__puzzlySqlite = db;
  }
  return globalForDb.__puzzlySqlite;
}

export function resetDbForTests(newPath = ":memory:"): DatabaseSync {
  if (globalForDb.__puzzlySqlite) {
    try {
      globalForDb.__puzzlySqlite.close();
    } catch {
      // ignore
    }
    globalForDb.__puzzlySqlite = undefined;
  }
  process.env.PUZZLY_DB_PATH = newPath;
  return getDb();
}

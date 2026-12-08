-- ==============================================================================
-- PUZZLY CHESS — PostgreSQL / Supabase Production Schema Migration 001
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Users & Auth
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'moderator', 'admin')),
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  verification_token TEXT,
  reset_token TEXT,
  reset_expires_at TIMESTAMPTZ,
  google_id TEXT UNIQUE,
  is_banned BOOLEAN NOT NULL DEFAULT FALSE,
  ban_reason TEXT,
  preferred_language TEXT NOT NULL DEFAULT 'tr' CHECK (preferred_language IN ('tr', 'en')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Profiles
CREATE TABLE IF NOT EXISTS profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  username TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  avatar_url TEXT NOT NULL DEFAULT 'knight-violet',
  bio TEXT NOT NULL DEFAULT '',
  country TEXT NOT NULL DEFAULT 'TR',
  is_public BOOLEAN NOT NULL DEFAULT TRUE,
  board_theme TEXT NOT NULL DEFAULT 'midnight',
  piece_set TEXT NOT NULL DEFAULT 'classic',
  sound_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  premove_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_profiles_username_lower ON profiles (LOWER(username));

-- 3. Ratings (Glicko-2 per category)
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
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, category)
);
CREATE INDEX IF NOT EXISTS idx_ratings_category_rating ON ratings (category, rating DESC);

-- 4. Rating History
CREATE TABLE IF NOT EXISTS rating_history (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  rating INTEGER NOT NULL,
  game_id TEXT,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_rating_history_user_cat ON rating_history (user_id, category, recorded_at);

-- 5. Games
CREATE TABLE IF NOT EXISTS games (
  id TEXT PRIMARY KEY,
  white_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  black_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  white_name TEXT NOT NULL DEFAULT 'White',
  black_name TEXT NOT NULL DEFAULT 'Black',
  is_vs_ai BOOLEAN NOT NULL DEFAULT FALSE,
  ai_level INTEGER,
  mode TEXT NOT NULL CHECK (mode IN ('quick', 'rated', 'casual', 'friend', 'tournament', 'ai')),
  category TEXT NOT NULL CHECK (category IN ('bullet', 'blitz', 'rapid', 'custom')),
  time_control_label TEXT NOT NULL,
  initial_ms INTEGER NOT NULL,
  increment_ms INTEGER NOT NULL,
  rated BOOLEAN NOT NULL DEFAULT FALSE,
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
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_games_white ON games (white_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_games_black ON games (black_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_games_status ON games (status);

-- 6. Moves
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
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (game_id, ply)
);
CREATE INDEX IF NOT EXISTS idx_game_moves_game_ply ON game_moves (game_id, ply);

-- 7. Private PIN Rooms
CREATE TABLE IF NOT EXISTS private_rooms (
  id TEXT PRIMARY KEY,
  pin TEXT NOT NULL UNIQUE,
  creator_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  guest_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  creator_color_pref TEXT NOT NULL DEFAULT 'random' CHECK (creator_color_pref IN ('w', 'b', 'random')),
  creator_ready BOOLEAN NOT NULL DEFAULT TRUE,
  guest_ready BOOLEAN NOT NULL DEFAULT FALSE,
  time_control_label TEXT NOT NULL DEFAULT '5+0',
  initial_ms INTEGER NOT NULL DEFAULT 300000,
  increment_ms INTEGER NOT NULL DEFAULT 0,
  rated BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'active', 'completed', 'expired')),
  game_id TEXT REFERENCES games(id) ON DELETE SET NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_private_rooms_pin ON private_rooms (pin);

-- 8. Matchmaking Queue
CREATE TABLE IF NOT EXISTS matchmaking_queue (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  time_control_label TEXT NOT NULL,
  initial_ms INTEGER NOT NULL,
  increment_ms INTEGER NOT NULL,
  rated BOOLEAN NOT NULL DEFAULT TRUE,
  rating INTEGER NOT NULL,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Friendships
CREATE TABLE IF NOT EXISTS friendships (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  friend_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, friend_id)
);

-- 10. Tournaments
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
  rated BOOLEAN NOT NULL DEFAULT TRUE,
  max_players INTEGER NOT NULL DEFAULT 64,
  rounds_total INTEGER NOT NULL DEFAULT 5,
  current_round INTEGER NOT NULL DEFAULT 0,
  duration_minutes INTEGER NOT NULL DEFAULT 45,
  status TEXT NOT NULL DEFAULT 'upcoming' CHECK (status IN ('upcoming', 'live', 'completed', 'cancelled')),
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ,
  is_daily_recurring BOOLEAN NOT NULL DEFAULT FALSE,
  schedule_cron TEXT,
  timezone TEXT NOT NULL DEFAULT 'Europe/Istanbul',
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Tournament Registrations & Standings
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
  withdrawn BOOLEAN NOT NULL DEFAULT FALSE,
  registered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tournament_id, user_id)
);

-- 12. Tournament Pairings
CREATE TABLE IF NOT EXISTS tournament_pairings (
  id TEXT PRIMARY KEY,
  tournament_id TEXT NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  round_number INTEGER NOT NULL,
  white_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  black_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  game_id TEXT REFERENCES games(id) ON DELETE SET NULL,
  result TEXT NOT NULL DEFAULT '*',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'completed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. Puzzles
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
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. Puzzle Attempts
CREATE TABLE IF NOT EXISTS puzzle_attempts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  puzzle_id TEXT NOT NULL REFERENCES puzzles(id) ON DELETE CASCADE,
  solved BOOLEAN NOT NULL,
  attempts_count INTEGER NOT NULL DEFAULT 1,
  solve_ms INTEGER NOT NULL DEFAULT 0,
  rating_before INTEGER NOT NULL,
  rating_after INTEGER NOT NULL,
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 15. Lessons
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
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 16. Lesson Progress
CREATE TABLE IF NOT EXISTS lesson_progress (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  current_step INTEGER NOT NULL DEFAULT 0,
  completed_at TIMESTAMPTZ,
  PRIMARY KEY (user_id, lesson_id)
);

-- 17. Achievements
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

-- 18. User Achievements
CREATE TABLE IF NOT EXISTS user_achievements (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  achievement_id TEXT NOT NULL REFERENCES achievements(id) ON DELETE CASCADE,
  earned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, achievement_id)
);

-- 19. Post-Game AI Analyses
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
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 20. Educational SEO Articles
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
  published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 21. Notifications
CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title_tr TEXT NOT NULL,
  title_en TEXT NOT NULL,
  body_tr TEXT NOT NULL,
  body_en TEXT NOT NULL,
  link TEXT,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications (user_id, is_read, created_at DESC);

-- 22. Fair-Play & Abuse Reports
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
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ
);

-- 23. Admin Audit Logs
CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT,
  metadata_json TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 24. Daily Activity Points (for Daily / Weekly / Monthly Leaderboards)
CREATE TABLE IF NOT EXISTS daily_activity_points (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  activity_date TEXT NOT NULL,
  points INTEGER NOT NULL DEFAULT 0,
  games_played INTEGER NOT NULL DEFAULT 0,
  puzzles_solved INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, activity_date)
);
CREATE INDEX IF NOT EXISTS idx_daily_activity_date_points ON daily_activity_points (activity_date, points DESC);

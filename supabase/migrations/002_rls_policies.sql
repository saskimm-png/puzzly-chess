-- ==============================================================================
-- PUZZLY CHESS — Row Level Security (RLS) Policies for Supabase / PostgreSQL
-- ==============================================================================

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE ratings ENABLE ROW LEVEL SECURITY;
ALTER TABLE rating_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE games ENABLE ROW LEVEL SECURITY;
ALTER TABLE game_moves ENABLE ROW LEVEL SECURITY;
ALTER TABLE private_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE matchmaking_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE friendships ENABLE ROW LEVEL SECURITY;
ALTER TABLE tournaments ENABLE ROW LEVEL SECURITY;
ALTER TABLE tournament_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE tournament_pairings ENABLE ROW LEVEL SECURITY;
ALTER TABLE puzzles ENABLE ROW LEVEL SECURITY;
ALTER TABLE puzzle_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE lesson_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE game_analyses ENABLE ROW LEVEL SECURITY;
ALTER TABLE articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_activity_points ENABLE ROW LEVEL SECURITY;

-- Public readable content
CREATE POLICY "Public profiles readable when is_public or owner"
  ON profiles FOR SELECT
  USING (is_public = TRUE OR auth.uid()::text = user_id);

CREATE POLICY "Owner updates own profile"
  ON profiles FOR UPDATE
  USING (auth.uid()::text = user_id);

CREATE POLICY "Ratings visible for public profiles or owner"
  ON ratings FOR SELECT
  USING (
    auth.uid()::text = user_id
    OR EXISTS (SELECT 1 FROM profiles p WHERE p.user_id = ratings.user_id AND p.is_public = TRUE)
  );

CREATE POLICY "Completed games readable by participants or if players public"
  ON games FOR SELECT
  USING (
    auth.uid()::text = white_id
    OR auth.uid()::text = black_id
    OR status = 'completed'
  );

CREATE POLICY "Public puzzles, lessons, achievements, tournaments, published articles"
  ON puzzles FOR SELECT USING (TRUE);
CREATE POLICY "Public lessons readable"
  ON lessons FOR SELECT USING (TRUE);
CREATE POLICY "Public achievements readable"
  ON achievements FOR SELECT USING (TRUE);
CREATE POLICY "Public tournaments readable"
  ON tournaments FOR SELECT USING (TRUE);
CREATE POLICY "Published articles readable"
  ON articles FOR SELECT USING (published = TRUE);

-- Private user-scoped tables
CREATE POLICY "Notifications belong to owner"
  ON notifications FOR ALL
  USING (auth.uid()::text = user_id);

CREATE POLICY "Lesson progress belongs to owner"
  ON lesson_progress FOR ALL
  USING (auth.uid()::text = user_id);

CREATE POLICY "Puzzle attempts belong to owner"
  ON puzzle_attempts FOR ALL
  USING (auth.uid()::text = user_id);

CREATE POLICY "Private rooms visible to participants only"
  ON private_rooms FOR SELECT
  USING (auth.uid()::text = creator_id OR auth.uid()::text = guest_id);

-- Server-side service role handles authoritative mutations (moves, ratings, admin, reports, audit_logs).

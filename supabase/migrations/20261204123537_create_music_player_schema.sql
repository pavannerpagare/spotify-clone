/*
# Full-stack music player schema

1. Plain-English explanation
This migration gives the music player a cloud database so each user's liked
songs, playlists, and listening history are saved online and follow them
across devices, instead of living only in the browser's local storage.

2. New Tables
- `profiles`
  - `id` (uuid, primary key, matches the signed-in user's id)
  - `display_name` (text, shown in the UI)
  - `created_at` (timestamp)
- `favorites`
  - `id` (uuid, primary key)
  - `user_id` (uuid, owner, defaults to the signed-in user)
  - `song_id` (integer, the song's stable id from the song catalog)
  - `created_at` (timestamp)
  - unique constraint on (user_id, song_id) so a song can be liked once
- `playlists`
  - `id` (uuid, primary key)
  - `user_id` (uuid, owner, defaults to the signed-in user)
  - `name` (text, playlist name)
  - `created_at` (timestamp)
- `playlist_songs`
  - `id` (uuid, primary key)
  - `playlist_id` (uuid, the owning playlist; deleted along with it)
  - `song_id` (integer, the song's stable id)
  - `position` (integer, ordering within the playlist)
  - `added_at` (timestamp)
  - unique constraint on (playlist_id, song_id)
- `play_history`
  - `id` (uuid, primary key)
  - `user_id` (uuid, owner, defaults to the signed-in user)
  - `song_id` (integer, the song's stable id)
  - `played_at` (timestamp)
3. Modified Tables
- None. All tables are new.
4. Security
- Row Level Security enabled on every table.
- All policies scoped `TO authenticated` with ownership checks using
  `auth.uid()`; playlist song access is checked through the parent
  playlist's owner, so one user can never touch another user's playlists.
- Grants limited to `authenticated` for the verbs the app uses, so the
  anon (signed-out) role has no direct access to any user data.
5. Important notes
- `user_id` columns default to `auth.uid()` so frontend inserts that omit
  the owner still satisfy the policies.
- `song_id` intentionally has no foreign key: songs are defined in the
  frontend catalog (static files), not in the database.
*/

CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT 'Music Lover',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS favorites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  song_id integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, song_id)
);

CREATE TABLE IF NOT EXISTS playlists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS playlist_songs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  playlist_id uuid NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
  song_id integer NOT NULL,
  position integer NOT NULL DEFAULT 0,
  added_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (playlist_id, song_id)
);

CREATE TABLE IF NOT EXISTS play_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  song_id integer NOT NULL,
  played_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_favorites_user ON favorites(user_id);
CREATE INDEX IF NOT EXISTS idx_playlists_user ON playlists(user_id);
CREATE INDEX IF NOT EXISTS idx_playlist_songs_playlist ON playlist_songs(playlist_id);
CREATE INDEX IF NOT EXISTS idx_play_history_user ON play_history(user_id, played_at DESC);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE playlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE playlist_songs ENABLE ROW LEVEL SECURITY;
ALTER TABLE play_history ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON profiles TO authenticated;
GRANT SELECT, INSERT, DELETE ON favorites TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON playlists TO authenticated;
GRANT SELECT, INSERT, DELETE ON playlist_songs TO authenticated;
GRANT SELECT, INSERT ON play_history TO authenticated;

-- Profiles: each user reads and updates only their own row.
DROP POLICY IF EXISTS "read own profile" ON profiles;
CREATE POLICY "read own profile" ON profiles FOR SELECT
TO authenticated USING (auth.uid() = id);

DROP POLICY IF EXISTS "insert own profile" ON profiles;
CREATE POLICY "insert own profile" ON profiles FOR INSERT
TO authenticated WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "update own profile" ON profiles;
CREATE POLICY "update own profile" ON profiles FOR UPDATE
TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "delete own profile" ON profiles;
CREATE POLICY "delete own profile" ON profiles FOR DELETE
TO authenticated USING (auth.uid() = id);

-- Favorites: owner-scoped CRUD.
DROP POLICY IF EXISTS "read own favorites" ON favorites;
CREATE POLICY "read own favorites" ON favorites FOR SELECT
TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert own favorites" ON favorites;
CREATE POLICY "insert own favorites" ON favorites FOR INSERT
TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete own favorites" ON favorites;
CREATE POLICY "delete own favorites" ON favorites FOR DELETE
TO authenticated USING (auth.uid() = user_id);

-- Playlists: owner-scoped CRUD.
DROP POLICY IF EXISTS "read own playlists" ON playlists;
CREATE POLICY "read own playlists" ON playlists FOR SELECT
TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert own playlists" ON playlists;
CREATE POLICY "insert own playlists" ON playlists FOR INSERT
TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "update own playlists" ON playlists;
CREATE POLICY "update own playlists" ON playlists FOR UPDATE
TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete own playlists" ON playlists;
CREATE POLICY "delete own playlists" ON playlists FOR DELETE
TO authenticated USING (auth.uid() = user_id);

-- Playlist songs: access checked through the parent playlist's owner.
DROP POLICY IF EXISTS "read own playlist songs" ON playlist_songs;
CREATE POLICY "read own playlist songs" ON playlist_songs FOR SELECT
TO authenticated USING (
  EXISTS (
    SELECT 1 FROM playlists
    WHERE playlists.id = playlist_songs.playlist_id
    AND playlists.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "insert own playlist songs" ON playlist_songs;
CREATE POLICY "insert own playlist songs" ON playlist_songs FOR INSERT
TO authenticated WITH CHECK (
  EXISTS (
    SELECT 1 FROM playlists
    WHERE playlists.id = playlist_songs.playlist_id
    AND playlists.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "delete own playlist songs" ON playlist_songs;
CREATE POLICY "delete own playlist songs" ON playlist_songs FOR DELETE
TO authenticated USING (
  EXISTS (
    SELECT 1 FROM playlists
    WHERE playlists.id = playlist_songs.playlist_id
    AND playlists.user_id = auth.uid()
  )
);

-- Play history: append-only for the owner.
DROP POLICY IF EXISTS "read own play history" ON play_history;
CREATE POLICY "read own play history" ON play_history FOR SELECT
TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert own play history" ON play_history;
CREATE POLICY "insert own play history" ON play_history FOR INSERT
TO authenticated WITH CHECK (auth.uid() = user_id);
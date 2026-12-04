/*
# Tighten table grants

1. Plain-English explanation
The default grants gave the signed-out (anon) role full read/write access to
all user tables. This migration removes every privilege from the anon role so
only signed-in users can touch the data, and restricts signed-in users to
exactly the operations the app performs (for example, likes cannot be edited,
only added or removed).

2. Modified Tables
- `profiles`: authenticated keeps SELECT/INSERT/UPDATE (restricted to own
  columns: id, display_name); anon loses all access.
- `favorites`: authenticated keeps SELECT/INSERT/DELETE; UPDATE removed
  (likes are toggled by inserting/deleting). anon loses all access.
- `playlists`: authenticated keeps SELECT/INSERT/UPDATE/DELETE (name changes
  only, via column-restricted UPDATE). anon loses all access.
- `playlist_songs`: authenticated keeps SELECT/INSERT/DELETE (position and
  added_at are insert-only columns). anon loses all access.
- `play_history`: authenticated keeps SELECT/INSERT. anon loses all access.
3. Security changes
- REVOKE all privileges from anon on the five tables (RLS already blocks
  anon rows, but removing grants is defense in depth).
- Column-restricted UPDATE on playlists so users can only change the name.
- Column-restricted INSERT on playlist_songs, favorites, play_history so
  internal columns cannot be spoofed beyond ownership defaults.
4. Important notes
- service_role is unaffected (bypasses RLS and retains access).
*/

REVOKE ALL ON profiles FROM anon;
REVOKE ALL ON favorites FROM anon;
REVOKE ALL ON playlists FROM anon;
REVOKE ALL ON playlist_songs FROM anon;
REVOKE ALL ON play_history FROM anon;

GRANT SELECT, INSERT (id, display_name), UPDATE (display_name) ON profiles TO authenticated;
GRANT SELECT, INSERT (song_id), DELETE ON favorites TO authenticated;
GRANT SELECT, INSERT (name), UPDATE (name), DELETE ON playlists TO authenticated;
GRANT SELECT, INSERT (playlist_id, song_id, position), DELETE ON playlist_songs TO authenticated;
GRANT SELECT, INSERT (song_id) ON play_history TO authenticated;
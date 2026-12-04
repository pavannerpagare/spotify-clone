// Data layer: likes, playlists, and play history.
// Signed-in users get cloud storage (Supabase); guests use browser storage.

import { getSupabase, isSignedIn, getUserId } from "./supabase-client.js";

// ---------- Guest (local storage) state ----------

let guestFavorites = [];
let guestPlaylists = [];

function loadGuestData() {
  try {
    guestFavorites = JSON.parse(localStorage.getItem("favorites")) || [];
    guestPlaylists = JSON.parse(localStorage.getItem("playlists")) || [];
  } catch {
    guestFavorites = [];
    guestPlaylists = [];
  }
}

function saveGuestData() {
  localStorage.setItem("favorites", JSON.stringify(guestFavorites));
  localStorage.setItem("playlists", JSON.stringify(guestPlaylists));
}

// ---------- Cloud sync of legacy local data (first sign-in) ----------

export async function migrateLocalDataToCloud() {
  const favorites = JSON.parse(localStorage.getItem("favorites")) || [];
  const playlists = JSON.parse(localStorage.getItem("playlists")) || [];

  if (favorites.length === 0 && playlists.length === 0) return;

  const supabase = getSupabase();

  if (favorites.length > 0) {
    const rows = favorites.map((songId) => ({ song_id: songId }));
    await supabase.from("favorites").upsert(rows, { ignoreDuplicates: true });
  }

  for (const playlist of playlists) {
    if (!playlist.name || !Array.isArray(playlist.songs)) continue;
    const { data, error } = await supabase
      .from("playlists")
      .insert({ name: playlist.name })
      .select("id")
      .maybeSingle();
    if (error || !data) continue;
    if (playlist.songs.length > 0) {
      const rows = playlist.songs.map((songId, index) => ({
        playlist_id: data.id,
        song_id: songId,
        position: index,
      }));
      await supabase.from("playlist_songs").upsert(rows, { ignoreDuplicates: true });
    }
  }

  localStorage.removeItem("favorites");
  localStorage.removeItem("playlists");
}

// ---------- Favorites ----------

export async function getFavorites() {
  if (isSignedIn()) {
    const { data, error } = await getSupabase()
      .from("favorites")
      .select("song_id")
      .order("created_at", { ascending: true });
    if (error) return [];
    return data.map((row) => row.song_id);
  }
  loadGuestData();
  return [...guestFavorites];
}

export async function addFavorite(songId) {
  if (isSignedIn()) {
    const { error } = await getSupabase()
      .from("favorites")
      .upsert({ song_id: songId }, { ignoreDuplicates: true });
    return !error;
  }
  loadGuestData();
  if (!guestFavorites.includes(songId)) guestFavorites.push(songId);
  saveGuestData();
  return true;
}

export async function removeFavorite(songId) {
  if (isSignedIn()) {
    const { error } = await getSupabase()
      .from("favorites")
      .delete()
      .eq("song_id", songId);
    return !error;
  }
  loadGuestData();
  guestFavorites = guestFavorites.filter((id) => id !== songId);
  saveGuestData();
  return true;
}

// ---------- Playlists ----------

export async function getPlaylists() {
  if (isSignedIn()) {
    const supabase = getSupabase();
    const { data: playlists, error } = await supabase
      .from("playlists")
      .select("id, name, created_at")
      .order("created_at", { ascending: true });
    if (error) return [];
    if (playlists.length === 0) return [];
    const { data: songs } = await supabase
      .from("playlist_songs")
      .select("playlist_id, song_id, position")
      .order("position", { ascending: true });
    return playlists.map((p) => ({
      id: p.id,
      name: p.name,
      songs: (songs || [])
        .filter((s) => s.playlist_id === p.id)
        .map((s) => s.song_id),
    }));
  }
  loadGuestData();
  return guestPlaylists.map((p) => ({ ...p }));
}

export async function createPlaylist(name) {
  if (isSignedIn()) {
    const { data, error } = await getSupabase()
      .from("playlists")
      .insert({ name })
      .select("id, name")
      .maybeSingle();
    if (error || !data) return null;
    return { id: data.id, name: data.name, songs: [] };
  }
  loadGuestData();
  const playlist = { id: Date.now(), name, songs: [] };
  guestPlaylists.push(playlist);
  saveGuestData();
  return playlist;
}

export async function renamePlaylist(playlistId, newName) {
  if (isSignedIn()) {
    const { error } = await getSupabase()
      .from("playlists")
      .update({ name: newName })
      .eq("id", playlistId);
    return !error;
  }
  loadGuestData();
  const playlist = guestPlaylists.find((p) => String(p.id) === String(playlistId));
  if (playlist) playlist.name = newName;
  saveGuestData();
  return true;
}

export async function deletePlaylist(playlistId) {
  if (isSignedIn()) {
    const { error } = await getSupabase()
      .from("playlists")
      .delete()
      .eq("id", playlistId);
    return !error;
  }
  loadGuestData();
  guestPlaylists = guestPlaylists.filter((p) => String(p.id) !== String(playlistId));
  saveGuestData();
  return true;
}

export async function addSongToPlaylist(playlistId, songId) {
  if (isSignedIn()) {
    const { data: playlist } = await getSupabase()
      .from("playlists")
      .select("id")
      .eq("id", playlistId)
      .maybeSingle();
    if (!playlist) return "not_found";

    const { data: existing } = await getSupabase()
      .from("playlist_songs")
      .select("id")
      .eq("playlist_id", playlistId)
      .eq("song_id", songId)
      .maybeSingle();
    if (existing) return "duplicate";

    const { data: last } = await getSupabase()
      .from("playlist_songs")
      .select("position")
      .eq("playlist_id", playlistId)
      .order("position", { ascending: false })
      .limit(1)
      .maybeSingle();

    const { error } = await getSupabase().from("playlist_songs").insert({
      playlist_id: playlistId,
      song_id: songId,
      position: (last?.position ?? -1) + 1,
    });
    return error ? "error" : "added";
  }
  loadGuestData();
  const playlist = guestPlaylists.find((p) => String(p.id) === String(playlistId));
  if (!playlist) return "not_found";
  if (playlist.songs.includes(songId)) return "duplicate";
  playlist.songs.push(songId);
  saveGuestData();
  return "added";
}

export async function removeSongFromPlaylist(playlistId, songId) {
  if (isSignedIn()) {
    const { error } = await getSupabase()
      .from("playlist_songs")
      .delete()
      .eq("playlist_id", playlistId)
      .eq("song_id", songId);
    return !error;
  }
  loadGuestData();
  const playlist = guestPlaylists.find((p) => String(p.id) === String(playlistId));
  if (playlist) {
    playlist.songs = playlist.songs.filter((id) => id !== songId);
    saveGuestData();
  }
  return true;
}

// ---------- Play history ----------

export async function recordPlay(songId) {
  if (!isSignedIn()) return;
  await getSupabase().from("play_history").insert({ song_id: songId });
}

export async function getRecentPlays(limit = 6) {
  if (!isSignedIn()) return [];
  const { data, error } = await getSupabase()
    .from("play_history")
    .select("song_id, played_at")
    .order("played_at", { ascending: false })
    .limit(40);
  if (error) return [];
  const seen = new Set();
  const result = [];
  for (const row of data) {
    if (!seen.has(row.song_id)) {
      seen.add(row.song_id);
      result.push(row.song_id);
    }
    if (result.length >= limit) break;
  }
  return result;
}

export async function getDisplayName() {
  if (!isSignedIn()) return null;
  const { data } = await getSupabase()
    .from("profiles")
    .select("display_name")
    .maybeSingle();
  return data?.display_name || null;
}

export { getUserId };

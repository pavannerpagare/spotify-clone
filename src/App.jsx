import { useEffect, useMemo, useRef, useState } from "react";
import { libraryApi, useSession } from "./hooks/useLibrary.js";
import { songs } from "./data/songs.js";
import "./App.css";

const emptyLibrary = { favorites: [], playlists: [], history: [] };
const GUEST_LIBRARY_KEY = "soundwave_guest_library";
const VOLUME_KEY = "soundwave:volume";

function readGuestLibrary() {
  try {
    const saved = JSON.parse(localStorage.getItem(GUEST_LIBRARY_KEY));
    return {
      favorites: Array.isArray(saved?.favorites) ? saved.favorites : [],
      playlists: Array.isArray(saved?.playlists) ? saved.playlists : [],
      history: Array.isArray(saved?.history) ? saved.history : [],
    };
  } catch {
    return emptyLibrary;
  }
}

function formatTime(value) {
  if (!Number.isFinite(value)) return "0:00";
  const minutes = Math.floor(value / 60);
  return `${minutes}:${String(Math.floor(value % 60)).padStart(2, "0")}`;
}

export default function App() {
  const { user, register, login, logout } = useSession();
  const audioRef = useRef(null);
  const [library, setLibrary] = useState(readGuestLibrary);
  const [query, setQuery] = useState("");
  const [view, setView] = useState({ type: "all" });
  const [currentSong, setCurrentSong] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isShuffle, setIsShuffle] = useState(false);
  const [isRepeat, setIsRepeat] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(() => {
    const value = Number(localStorage.getItem(VOLUME_KEY));
    return Number.isFinite(value) && value >= 0 && value <= 1 ? value : 0.8;
  });
  const [notice, setNotice] = useState("");
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState("login");
  const [authBusy, setAuthBusy] = useState(false);

  const notify = (message) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 3000);
  };

  useEffect(() => {
    if (!user) {
      setLibrary(readGuestLibrary());
      return;
    }
    let cancelled = false;
    libraryApi.get()
      .then((data) => {
        if (!cancelled) setLibrary({
          favorites: data.favorites || [],
          playlists: data.playlists || [],
          history: data.history || [],
        });
      })
      .catch((error) => {
        if (!cancelled) notify(`Could not load your library: ${error.message}`);
      });
    return () => { cancelled = true; };
  }, [user]);

  useEffect(() => {
    if (!user) {
      try { localStorage.setItem(GUEST_LIBRARY_KEY, JSON.stringify(library)); } catch { /* Storage is optional. */ }
    }
  }, [library, user]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
    try { localStorage.setItem(VOLUME_KEY, String(volume)); } catch { /* Preference is optional. */ }
  }, [volume]);

  useEffect(() => {
    if (!currentSong || !audioRef.current) return;

    if (currentSong.sourceUrl) {
      setIsPlaying(false);
      window.open(currentSong.sourceUrl, "_blank", "noopener,noreferrer");
      return;
    }

    audioRef.current.src = currentSong.audio;
    audioRef.current.play().then(() => setIsPlaying(true)).catch(() => {
      setIsPlaying(false);
      notify("Playback could not start. Check the audio file and try again.");
    });
    if (user) libraryApi.recordPlay(currentSong.id).catch(() => {});
    setLibrary((previous) => ({
      ...previous,
      history: [currentSong.id, ...previous.history.filter((id) => id !== currentSong.id)].slice(0, 20),
    }));
  }, [currentSong]);

  const filteredSongs = useMemo(() => {
    let list = songs;
    if (view.type === "liked") list = songs.filter((song) => library.favorites.includes(song.id));
    if (view.type === "playlist") {
      const playlist = library.playlists.find((item) => String(item._id || item.id) === String(view.id));
      list = songs.filter((song) => playlist?.songs?.includes(song.id));
    }
    const normalized = query.trim().toLowerCase();
    if (normalized) list = list.filter((song) => `${song.title} ${song.artist}`.toLowerCase().includes(normalized));
    return list;
  }, [library, query, view]);

  const playSong = (song) => setCurrentSong(song);
  const playNext = () => {
    if (!songs.length) return;
    const index = currentSong ? songs.findIndex((song) => song.id === currentSong.id) : -1;
    const nextIndex = isShuffle
      ? Math.floor(Math.random() * songs.length)
      : (index + 1) % songs.length;
    setCurrentSong(songs[nextIndex]);
  };
  const playPrevious = () => {
    if (!songs.length) return;
    if (audioRef.current?.currentTime > 3) {
      audioRef.current.currentTime = 0;
      return;
    }
    const index = currentSong ? songs.findIndex((song) => song.id === currentSong.id) : 0;
    setCurrentSong(songs[(index - 1 + songs.length) % songs.length]);
  };

  const toggleFavorite = async (song) => {
    const liked = library.favorites.includes(song.id);
    try {
      if (user) {
        if (liked) await libraryApi.removeFavorite(song.id);
        else await libraryApi.addFavorite(song.id);
      }
      setLibrary((previous) => ({
        ...previous,
        favorites: liked
          ? previous.favorites.filter((id) => id !== song.id)
          : [...previous.favorites, song.id],
      }));
    } catch (error) { notify(error.message); }
  };

  const createPlaylist = async () => {
    const name = window.prompt("Name your playlist:")?.trim();
    if (!name) return;
    try {
      const playlist = user ? await libraryApi.createPlaylist(name) : { id: crypto.randomUUID(), name, songs: [] };
      setLibrary((previous) => ({ ...previous, playlists: [...previous.playlists, playlist] }));
      notify(`Created playlist “${name}”`);
    } catch (error) { notify(error.message); }
  };

  const addToPlaylist = async (song) => {
    if (!library.playlists.length) {
      notify("Create a playlist first.");
      return;
    }
    const choices = library.playlists.map((playlist, index) => `${index + 1}. ${playlist.name}`).join("\n");
    const selection = Number(window.prompt(`Add “${song.title}” to which playlist?\n${choices}`));
    const playlist = library.playlists[selection - 1];
    if (!playlist) return;
    if (playlist.songs?.includes(song.id)) return notify("That song is already in this playlist.");
    try {
      if (user) await libraryApi.addToPlaylist(playlist._id, song.id);
      setLibrary((previous) => ({
        ...previous,
        playlists: previous.playlists.map((item) => (item._id || item.id) === (playlist._id || playlist.id)
          ? { ...item, songs: [...(item.songs || []), song.id] }
          : item),
      }));
      notify(`Added to “${playlist.name}”`);
    } catch (error) { notify(error.message); }
  };

  const removePlaylist = async (playlist) => {
    if (!window.confirm(`Delete “${playlist.name}”?`)) return;
    try {
      if (user) await libraryApi.deletePlaylist(playlist._id);
      setLibrary((previous) => ({
        ...previous,
        playlists: previous.playlists.filter((item) => (item._id || item.id) !== (playlist._id || playlist.id)),
      }));
      if (view.type === "playlist" && String(view.id) === String(playlist._id || playlist.id)) setView({ type: "all" });
    } catch (error) { notify(error.message); }
  };

  const submitAuth = async (event) => {
    event.preventDefault();
    setAuthBusy(true);
    const form = new FormData(event.currentTarget);
    try {
      if (authMode === "register") await register(form.get("name"), form.get("email"), form.get("password"));
      else await login(form.get("email"), form.get("password"));
      setAuthOpen(false);
      notify("Signed in successfully.");
    } catch (error) { notify(error.message); }
    finally { setAuthBusy(false); }
  };

  const togglePlayback = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!currentSong) return playSong(songs[0]);
    if (currentSong.sourceUrl) {
      window.open(currentSong.sourceUrl, "_blank", "noopener,noreferrer");
      return;
    }
    if (audio.paused) audio.play().then(() => setIsPlaying(true)).catch(() => notify("Could not start playback."));
    else { audio.pause(); setIsPlaying(false); }
  };

  const heading = view.type === "liked"
    ? "Liked songs"
    : view.type === "playlist"
      ? library.playlists.find((item) => String(item._id || item.id) === String(view.id))?.name || "Playlist"
      : "All songs";

  return (
    <div className="sw-shell">
      <aside className="sw-sidebar">
        <a className="sw-brand" href="#home" onClick={(event) => { event.preventDefault(); setView({ type: "all" }); }}>
          <img src="/logo.png" alt="" /><span>Soundwave</span>
        </a>
        <label className="sw-search"><span aria-hidden="true">⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search songs or artists" aria-label="Search songs or artists" /></label>
        <div className="sw-nav">
          <button className={view.type === "all" ? "active" : ""} onClick={() => setView({ type: "all" })}>⌂ <span>Home</span></button>
          <button className={view.type === "liked" ? "active" : ""} onClick={() => setView({ type: "liked" })}>♥ <span>Liked songs ({library.favorites.length})</span></button>
        </div>
        <div className="sw-playlists-head"><span>Your playlists</span><button onClick={createPlaylist} aria-label="Create playlist">＋</button></div>
        <div className="sw-playlists">
          {library.playlists.map((playlist) => <div className="sw-playlist-row" key={playlist._id || playlist.id}>
            <button onClick={() => setView({ type: "playlist", id: playlist._id || playlist.id })}>♫ <span>{playlist.name}</span></button>
            <button className="sw-delete" onClick={() => removePlaylist(playlist)} aria-label={`Delete ${playlist.name}`}>×</button>
          </div>)}
          {!library.playlists.length && <p className="sw-muted">Your playlists will show up here.</p>}
        </div>
        <div className="sw-account">
          {user ? <><span>Signed in as <strong>{user.name || user.email}</strong></span><button className="sw-secondary" onClick={logout}>Sign out</button></> : <><span>Sign in to sync your library between devices.</span><button className="sw-secondary" onClick={() => setAuthOpen(true)}>Sign in / Sign up</button></>}
        </div>
      </aside>

      <main className="sw-main" id="home">
        <header className="sw-topbar"><div><span className="sw-eyebrow">YOUR MUSIC, YOUR WAY</span><h1>{heading}</h1></div><button className="sw-primary" onClick={createPlaylist}>＋ New playlist</button></header>
        {view.type === "all" && !query && <section className="sw-welcome"><div><span className="sw-eyebrow">SOUNDWAVE PLAYER</span><h2>Find your next repeat.</h2><p>Play a track, build a playlist, and make this library yours.</p></div><button className="sw-primary" onClick={() => playSong(songs[0])}>▶ Start listening</button></section>}
        <section className="sw-catalog" aria-label={heading}>
          {filteredSongs.map((song) => <article className="sw-card" key={song.id}>
            <button className="sw-art-button" onClick={() => playSong(song)} aria-label={`Play ${song.title}`}><img src={song.image} alt={`${song.title} artwork`} /><span>▶</span></button>
            <div className="sw-card-info"><h2>{song.title}</h2><p>{song.artist}</p></div>
            <div className="sw-card-actions"><button onClick={() => toggleFavorite(song)} aria-label={library.favorites.includes(song.id) ? "Unlike song" : "Like song"} aria-pressed={library.favorites.includes(song.id)}>{library.favorites.includes(song.id) ? "♥ Liked" : "♡ Like"}</button><button onClick={() => addToPlaylist(song)}>＋ Playlist</button></div>
          </article>)}
          {!filteredSongs.length && <p className="sw-empty">No tracks match this view. Try another search or add some liked songs.</p>}
        </section>
        <footer className="sw-footer">Independent music-player portfolio project · Use audio you have permission to publish.</footer>
      </main>

      <section className="sw-player" aria-label="Audio player">
        <audio ref={audioRef} onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)} onLoadedMetadata={(event) => setDuration(event.currentTarget.duration || 0)} onEnded={() => isRepeat ? togglePlayback() : playNext()} />
        <div className="sw-now-playing">{currentSong ? <img src={currentSong.image} alt="" /> : <div className="sw-art-placeholder">♫</div>}<div><strong>{currentSong?.title || "Choose a track"}</strong><span>{currentSong?.artist || "Soundwave"}</span></div></div>
        <div className="sw-play-controls"><div className="sw-control-buttons"><button aria-pressed={isShuffle} onClick={() => setIsShuffle(!isShuffle)} title="Shuffle">⇄</button><button onClick={playPrevious} title="Previous track">|◀</button><button className="sw-play" onClick={togglePlayback} aria-label={isPlaying ? "Pause" : "Play"}>{isPlaying ? "Ⅱ" : "▶"}</button><button onClick={playNext} title="Next track">▶|</button><button aria-pressed={isRepeat} onClick={() => setIsRepeat(!isRepeat)} title="Repeat">↻</button></div>
          <div className="sw-progress"><span>{formatTime(currentTime)}</span><input type="range" min="0" max={duration || 0} step="0.1" value={Math.min(currentTime, duration || 0)} onChange={(event) => { if (audioRef.current) audioRef.current.currentTime = Number(event.target.value); }} aria-label="Track progress" /><span>{formatTime(duration)}</span></div>
        </div>
        <label className="sw-volume">🔊<input type="range" min="0" max="1" step="0.01" value={volume} onChange={(event) => setVolume(Number(event.target.value))} aria-label="Volume" /></label>
      </section>

      {authOpen && <div className="sw-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setAuthOpen(false); }}><section className="sw-auth" role="dialog" aria-modal="true" aria-labelledby="auth-title"><button className="sw-modal-close" onClick={() => setAuthOpen(false)} aria-label="Close">×</button><span className="sw-eyebrow">YOUR LIBRARY, SYNCED</span><h2 id="auth-title">{authMode === "login" ? "Welcome back" : "Create your account"}</h2><p>Sign in to keep playlists and favorites with your account.</p><div className="sw-auth-tabs"><button className={authMode === "login" ? "selected" : ""} onClick={() => setAuthMode("login")}>Sign in</button><button className={authMode === "register" ? "selected" : ""} onClick={() => setAuthMode("register")}>Sign up</button></div><form onSubmit={submitAuth}>{authMode === "register" && <input name="name" placeholder="Name" maxLength="80" />}<input name="email" type="email" autoComplete="email" placeholder="Email" required /><input name="password" type="password" autoComplete={authMode === "login" ? "current-password" : "new-password"} minLength="6" placeholder="Password (6+ characters)" required /><button className="sw-primary" disabled={authBusy}>{authBusy ? "Please wait…" : authMode === "login" ? "Sign in" : "Create account"}</button></form></section></div>}
      {notice && <div className="sw-notice" role="status">{notice}</div>}
    </div>
  );
}

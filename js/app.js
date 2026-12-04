// Main application: rendering, player controls, and event wiring.

import { songs, getSongById } from "./songs.js";
import {
  getFavorites,
  addFavorite,
  removeFavorite,
  getPlaylists,
  createPlaylist,
  deletePlaylist,
  addSongToPlaylist,
  removeSongFromPlaylist,
  recordPlay,
  getRecentPlays,
} from "./data.js";
import { isSignedIn, getDisplayName, getSupabase, setSession } from "./supabase-client.js";
import { showAuthScreen } from "./auth.js";
import { showToast, showSuccess, showError } from "./toast.js";
import { openModal } from "./modal.js";

// ---------- Element references ----------

const songsContainer = document.getElementById("songsContainer");
const audioPlayer = document.getElementById("audioPlayer");
const playPauseBtn = document.getElementById("playPauseBtn");
const previousBtn = document.getElementById("previousBtn");
const nextBtn = document.getElementById("nextBtn");
const shuffleBtn = document.getElementById("shuffleBtn");
const repeatBtn = document.getElementById("repeatBtn");
const progressBar = document.getElementById("progressBar");
const currentTimeEl = document.getElementById("currentTime");
const durationEl = document.getElementById("duration");
const volumeBar = document.getElementById("volumeBar");
const muteBtn = document.getElementById("muteBtn");
const searchInput = document.getElementById("searchInput");
const likedSongsBtn = document.getElementById("likedSongsBtn");
const homeBtn = document.getElementById("homeBtn");
const playlistsContainer = document.getElementById("playlistsContainer");
const createPlaylistBtn = document.getElementById("createPlaylistBtn");
const currentSongImage = document.getElementById("currentSongImage");
const currentSongTitle = document.getElementById("currentSongTitle");
const currentSongArtist = document.getElementById("currentSongArtist");
const recentSection = document.getElementById("recentSection");
const recentContainer = document.getElementById("recentContainer");
const authBtnArea = document.getElementById("authBtnArea");

// ---------- App state ----------

let favorites = [];
let playlists = [];
let currentSongIndex = 0;
let isRepeat = false;
let isShuffle = false;
let currentView = { type: "all" }; // all | liked | playlist:<id>

// ---------- Rendering ----------

function createSongCard(song, options = {}) {
  const card = document.createElement("div");
  card.classList.add("card");

  const isLiked = favorites.includes(song.id);
  const isCurrent = songs[currentSongIndex] && songs[currentSongIndex].id === song.id;

  card.innerHTML = `
    <div class="card-art">
      <img src="${song.image}" class="card-img" alt="${song.title}">
      <button class="card-play-btn" aria-label="Play ${song.title}">
        <i class="fa-solid fa-play"></i>
      </button>
    </div>
    <p class="card-title">${song.title}</p>
    <p class="card-info">${song.artist}</p>
    <div class="card-actions">
      <button class="favorite-btn" aria-label="Like">${isLiked ? "❤️" : "♡"}</button>
      <button class="add-playlist-btn"><i class="fa-solid fa-plus"></i> Playlist</button>
      ${options.removeBtn ? '<button class="remove-playlist-btn">Remove</button>' : ""}
    </div>
  `;

  if (isCurrent) card.classList.add("card-current");

  card.querySelector(".card-play-btn").addEventListener("click", (e) => {
    e.stopPropagation();
    playSong(song);
  });

  card.addEventListener("click", () => playSong(song));

  const favoriteBtn = card.querySelector(".favorite-btn");
  favoriteBtn.addEventListener("click", async (e) => {
    e.stopPropagation();
    if (favorites.includes(song.id)) {
      const ok = await removeFavorite(song.id);
      if (!ok) return showError("Could not update. Try again.");
      favorites = favorites.filter((id) => id !== song.id);
      favoriteBtn.textContent = "♡";
      showToast(`Removed "${song.title}" from Liked Songs`);
    } else {
      const ok = await addFavorite(song.id);
      if (!ok) return showError("Could not update. Try again.");
      favorites.push(song.id);
      favoriteBtn.textContent = "❤️";
      showToast(`Added "${song.title}" to Liked Songs`, "success");
    }
    if (currentView.type === "liked") renderView();
  });

  const addBtn = card.querySelector(".add-playlist-btn");
  addBtn.addEventListener("click", async (e) => {
    e.stopPropagation();
    await handleAddToPlaylist(song);
  });

  const removeBtn = card.querySelector(".remove-playlist-btn");
  if (removeBtn && options.playlistId) {
    removeBtn.addEventListener("click", async (e) => {
      e.stopPropagation();
      const ok = await removeSongFromPlaylist(options.playlistId, song.id);
      if (!ok) return showError("Could not remove. Try again.");
      const playlist = playlists.find((p) => String(p.id) === String(options.playlistId));
      if (playlist) playlist.songs = playlist.songs.filter((id) => id !== song.id);
      showToast(`Removed from "${playlist ? playlist.name : "playlist"}"`);
      renderView();
    });
  }

  return card;
}

function renderCards(list, options = {}) {
  songsContainer.innerHTML = "";
  if (list.length === 0) {
    songsContainer.innerHTML = `<p class="card-info empty-state">${options.emptyMessage || "Nothing here yet."}</p>`;
    return;
  }
  for (const song of list) {
    songsContainer.appendChild(createSongCard(song, options));
  }
}

function renderView() {
  if (currentView.type === "all") {
    renderCards(songs, { emptyMessage: "No songs found." });
  } else if (currentView.type === "liked") {
    const liked = songs.filter((s) => favorites.includes(s.id));
    renderCards(liked, { emptyMessage: "You haven't liked any songs yet." });
  } else if (currentView.type === "playlist") {
    const playlist = playlists.find((p) => String(p.id) === String(currentView.id));
    if (!playlist) {
      currentView = { type: "all" };
      renderView();
      return;
    }
    const playlistSongs = playlist.songs.map(getSongById).filter(Boolean);
    renderCards(playlistSongs, {
      removeBtn: true,
      playlistId: playlist.id,
      emptyMessage: "This playlist is empty. Add songs from Home.",
    });
  }
}

async function renderPlaylists() {
  playlistsContainer.innerHTML = "";
  for (const playlist of playlists) {
    const el = document.createElement("div");
    el.className = "playlist-option";
    el.innerHTML = `
      <span>📁</span>
      <span class="playlist-name">${playlist.name}</span>
      <button class="playlist-delete-btn" aria-label="Delete playlist">🗑</button>
    `;
    el.addEventListener("click", () => {
      currentView = { type: "playlist", id: playlist.id };
      renderView();
      updateActiveNav();
    });
    el.querySelector(".playlist-delete-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      confirmDeletePlaylist(playlist);
    });
    playlistsContainer.appendChild(el);
  }
}

async function renderRecent() {
  if (!isSignedIn()) {
    recentSection.style.display = "none";
    return;
  }
  const recentIds = await getRecentPlays(6);
  const recentSongs = recentIds.map(getSongById).filter(Boolean);
  if (recentSongs.length === 0) {
    recentSection.style.display = "none";
    return;
  }
  recentSection.style.display = "";
  recentContainer.innerHTML = "";
  for (const song of recentSongs) {
    const card = createSongCard(song);
    recentContainer.appendChild(card);
  }
}

function updateActiveNav() {
  document.querySelectorAll(".nav-option, .liked-songs-option, .playlist-option").forEach((el) => {
    el.style.opacity = "";
  });
}

// ---------- Player ----------

function playSong(song) {
  currentSongIndex = songs.indexOf(song);
  audioPlayer.src = song.audio;
  currentSongImage.src = song.image;
  currentSongTitle.textContent = song.title;
  currentSongArtist.textContent = song.artist;
  audioPlayer.play().catch(() => showToast("Tap the play button to start audio", "error"));
  recordPlay(song.id).then(renderRecent).catch(() => {});
  document.querySelectorAll(".card-current").forEach((c) => c.classList.remove("card-current"));
}

playPauseBtn.addEventListener("click", () => {
  if (!audioPlayer.src) {
    if (songs.length > 0) playSong(songs[0]);
    return;
  }
  if (audioPlayer.paused) audioPlayer.play();
  else audioPlayer.pause();
});

audioPlayer.addEventListener("play", () => {
  playPauseBtn.innerHTML = '<i class="fa-solid fa-pause"></i>';
});

audioPlayer.addEventListener("pause", () => {
  playPauseBtn.innerHTML = '<i class="fa-solid fa-play"></i>';
});

audioPlayer.addEventListener("loadedmetadata", () => {
  progressBar.max = audioPlayer.duration;
  durationEl.textContent = formatTime(audioPlayer.duration);
});

audioPlayer.addEventListener("timeupdate", () => {
  progressBar.value = audioPlayer.currentTime;
  currentTimeEl.textContent = formatTime(audioPlayer.currentTime);
});

progressBar.addEventListener("input", () => {
  audioPlayer.currentTime = progressBar.value;
});

function nextSong() {
  if (isShuffle && songs.length > 1) {
    let randomIndex;
    do {
      randomIndex = Math.floor(Math.random() * songs.length);
    } while (randomIndex === currentSongIndex);
    currentSongIndex = randomIndex;
  } else {
    currentSongIndex = (currentSongIndex + 1) % songs.length;
  }
  playSong(songs[currentSongIndex]);
}

function previousSong() {
  currentSongIndex = (currentSongIndex - 1 + songs.length) % songs.length;
  playSong(songs[currentSongIndex]);
}

nextBtn.addEventListener("click", nextSong);
previousBtn.addEventListener("click", previousSong);

repeatBtn.addEventListener("click", () => {
  isRepeat = !isRepeat;
  repeatBtn.style.opacity = isRepeat ? "1" : "0.7";
  showToast(isRepeat ? "Repeat on" : "Repeat off");
});

shuffleBtn.addEventListener("click", () => {
  isShuffle = !isShuffle;
  shuffleBtn.style.opacity = isShuffle ? "1" : "0.7";
  showToast(isShuffle ? "Shuffle on" : "Shuffle off");
});

audioPlayer.addEventListener("ended", () => {
  if (isRepeat) {
    audioPlayer.currentTime = 0;
    audioPlayer.play();
  } else {
    nextSong();
  }
});

// ---------- Volume ----------

volumeBar.addEventListener("input", () => {
  audioPlayer.volume = volumeBar.value;
  audioPlayer.muted = Number(volumeBar.value) === 0;
  muteBtn.textContent = audioPlayer.muted ? "🔇" : "🔊";
});

muteBtn.addEventListener("click", () => {
  audioPlayer.muted = !audioPlayer.muted;
  muteBtn.textContent = audioPlayer.muted ? "🔇" : "🔊";
});

// ---------- Search ----------

searchInput.addEventListener("input", () => {
  const text = searchInput.value.toLowerCase().trim();
  if (!text) {
    renderView();
    return;
  }
  const filtered = songs.filter(
    (s) =>
      s.title.toLowerCase().includes(text) ||
      s.artist.toLowerCase().includes(text)
  );
  renderCards(filtered, { emptyMessage: `No results for "${searchInput.value}".` });
});

// ---------- Navigation ----------

homeBtn.addEventListener("click", () => {
  currentView = { type: "all" };
  searchInput.value = "";
  renderView();
});

likedSongsBtn.addEventListener("click", () => {
  currentView = { type: "liked" };
  searchInput.value = "";
  renderView();
});

// ---------- Playlists ----------

createPlaylistBtn.addEventListener("click", () => {
  openModal({
    title: "Create Playlist",
    fields: [{ name: "playlistName", placeholder: "Playlist name" }],
    actions: [
      { label: "Cancel", style: "ghost" },
      {
        label: "Create",
        onClick: async (fields, close) => {
          const name = fields.playlistName.value.trim();
          if (!name) return showError("Please enter a playlist name.");
          const playlist = await createPlaylist(name);
          if (!playlist) return showError("Could not create playlist. Try again.");
          playlists.push(playlist);
          await renderPlaylists();
          close(null);
          showSuccess(`Playlist "${name}" created`);
        },
      },
    ],
  });
});

async function handleAddToPlaylist(song) {
  if (playlists.length === 0) {
    openModal({
      title: "No playlists yet",
      body: "Create a playlist first, then add songs to it.",
      actions: [
        { label: "Later", style: "ghost" },
        {
          label: "Create Playlist",
          onClick: (fields, close) => {
            close(null);
            createPlaylistBtn.click();
          },
        },
      ],
    });
    return;
  }

  openModal({
    title: `Add "${song.title}" to playlist`,
    body: playlists.map((p, i) => `${i + 1}. ${p.name}`).join("\n"),
    fields: [{ name: "playlistNumber", placeholder: "Playlist number" }],
    actions: [
      { label: "Cancel", style: "ghost" },
      {
        label: "Add",
        onClick: async (fields, close) => {
          const index = Number(fields.playlistNumber.value) - 1;
          if (isNaN(index) || index < 0 || index >= playlists.length) {
            return showError("Invalid playlist number.");
          }
          const playlist = playlists[index];
          const result = await addSongToPlaylist(playlist.id, song.id);
          if (result === "duplicate") return showError("Already in this playlist.");
          if (result !== "added") return showError("Could not add. Try again.");
          playlist.songs.push(song.id);
          close(null);
          showSuccess(`Added to "${playlist.name}"`);
          if (currentView.type === "playlist" && String(currentView.id) === String(playlist.id)) renderView();
        },
      },
    ],
  });
}

function confirmDeletePlaylist(playlist) {
  openModal({
    title: `Delete "${playlist.name}"?`,
    body: "This removes the playlist but keeps your liked songs. This cannot be undone.",
    actions: [
      { label: "Cancel", style: "ghost" },
      {
        label: "Delete",
        style: "danger",
        onClick: async (fields, close) => {
          const ok = await deletePlaylist(playlist.id);
          if (!ok) return showError("Could not delete. Try again.");
          playlists = playlists.filter((p) => String(p.id) !== String(playlist.id));
          await renderPlaylists();
          if (currentView.type === "playlist" && String(currentView.id) === String(playlist.id)) {
            currentView = { type: "all" };
          }
          renderView();
          close(null);
          showToast(`Deleted "${playlist.name}"`);
        },
      },
    ],
  });
}

// ---------- Keyboard shortcuts ----------

document.addEventListener("keydown", (e) => {
  const typing = ["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName);
  if (typing) return;
  if (e.key === " ") {
    e.preventDefault();
    playPauseBtn.click();
  } else if (e.key === "ArrowRight" && e.shiftKey) {
    nextSong();
  } else if (e.key === "ArrowLeft" && e.shiftKey) {
    previousSong();
  } else if (e.key === "/") {
    e.preventDefault();
    searchInput.focus();
  }
});

// ---------- Auth UI (header) ----------

function renderAuthArea() {
  if (isSignedIn()) {
    authBtnArea.innerHTML = `
      <span class="user-chip">👋 ${getDisplayName() || "Music Lover"}</span>
      <button class="badge dark-badge" id="signOutBtn">Sign out</button>
    `;
    document.getElementById("signOutBtn").addEventListener("click", async () => {
      await getSupabase().auth.signOut();
      location.reload();
    });
  } else {
    authBtnArea.innerHTML = `
      <button class="badge dark-badge" id="signInHeaderBtn">Sign in</button>
    `;
    document.getElementById("signInHeaderBtn").addEventListener("click", () => {
      document.getElementById("authOverlay").classList.add("auth-visible");
    });
  }
}

// ---------- Boot ----------

let initialized = false;

async function init() {
  if (initialized) return;
  initialized = true;

  const supabase = getSupabase();
  favorites = await getFavorites();
  playlists = await getPlaylists();
  renderView();
  await renderPlaylists();
  await renderRecent();

  supabase.auth.onAuthStateChange((event, session) => {
    (async () => {
      if (event === "SIGNED_OUT") location.reload();
    })();
  });
}

(async () => {
  const supabase = getSupabase();
  const { data } = await supabase.auth.getSession();

  if (data?.session?.user) {
    setSession(data.session.user);
    renderAuthArea();
    await init();
  } else {
    showAuthScreen(async () => {
      renderAuthArea();
      await init();
    });
  }
})();

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);
  return `${minutes}:${remainingSeconds.toString().padStart(2, "0")}`;
}

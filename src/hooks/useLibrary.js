import { useEffect, useState } from "react";

const API = "/api";

async function request(path, options = {}) {
  const token = localStorage.getItem("soundwave_token");
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`${API}${path}`, { ...options, headers });
  if (response.status === 204) return null;
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.message || "Request failed");
  return body;
}

export function useSession() {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem("soundwave_user")); } catch { return null; }
  });

  useEffect(() => {
    if (user) localStorage.setItem("soundwave_user", JSON.stringify(user));
    else localStorage.removeItem("soundwave_user");
  }, [user]);

  const register = async (name, email, password) => {
    const data = await request("/auth/register", { method: "POST", body: JSON.stringify({ name, email, password }) });
    localStorage.setItem("soundwave_token", data.token);
    setUser(data.user);
  };
  const login = async (email, password) => {
    const data = await request("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
    localStorage.setItem("soundwave_token", data.token);
    setUser(data.user);
  };
  const logout = () => {
    localStorage.removeItem("soundwave_token");
    setUser(null);
  };

  return { user, register, login, logout };
}

export const libraryApi = {
  get: () => request("/library"),
  addFavorite: (id) => request(`/library/favorites/${id}`, { method: "POST" }),
  removeFavorite: (id) => request(`/library/favorites/${id}`, { method: "DELETE" }),
  createPlaylist: (name) => request("/library/playlists", { method: "POST", body: JSON.stringify({ name }) }),
  renamePlaylist: (id, name) => request(`/library/playlists/${id}`, { method: "PATCH", body: JSON.stringify({ name }) }),
  deletePlaylist: (id) => request(`/library/playlists/${id}`, { method: "DELETE" }),
  addToPlaylist: (playlistId, songId) => request(`/library/playlists/${playlistId}/songs/${songId}`, { method: "POST" }),
  removeFromPlaylist: (playlistId, songId) => request(`/library/playlists/${playlistId}/songs/${songId}`, { method: "DELETE" }),
  recordPlay: (songId) => request(`/library/history/${songId}`, { method: "POST" }),
};

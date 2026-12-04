import express from "express";
import requireAuth from "../middleware/auth.js";

const router = express.Router();
router.use(requireAuth);

router.get("/", async (req, res) => {
  res.json({
    favorites: req.user.favorites,
    playlists: req.user.playlists,
    history: req.user.playHistory.slice(-40).reverse(),
  });
});

router.post("/favorites/:songId", async (req, res) => {
  const songId = Number(req.params.songId);
  if (!Number.isInteger(songId)) return res.status(400).json({ message: "Invalid song ID" });
  await req.user.updateOne({ $addToSet: { favorites: songId } });
  res.status(204).end();
});

router.delete("/favorites/:songId", async (req, res) => {
  const songId = Number(req.params.songId);
  await req.user.updateOne({ $pull: { favorites: songId } });
  res.status(204).end();
});

router.post("/playlists", async (req, res) => {
  const name = String(req.body.name || "").trim().slice(0, 80);
  if (!name) return res.status(400).json({ message: "Playlist name is required" });
  req.user.playlists.push({ name, songs: [] });
  await req.user.save();
  res.status(201).json(req.user.playlists.at(-1));
});

router.patch("/playlists/:playlistId", async (req, res) => {
  const playlist = req.user.playlists.id(req.params.playlistId);
  if (!playlist) return res.status(404).json({ message: "Playlist not found" });
  const name = String(req.body.name || "").trim().slice(0, 80);
  if (!name) return res.status(400).json({ message: "Playlist name is required" });
  playlist.name = name;
  await req.user.save();
  res.json(playlist);
});

router.delete("/playlists/:playlistId", async (req, res) => {
  const playlist = req.user.playlists.id(req.params.playlistId);
  if (!playlist) return res.status(404).json({ message: "Playlist not found" });
  playlist.deleteOne();
  await req.user.save();
  res.status(204).end();
});

router.post("/playlists/:playlistId/songs/:songId", async (req, res) => {
  const playlist = req.user.playlists.id(req.params.playlistId);
  if (!playlist) return res.status(404).json({ message: "Playlist not found" });
  const songId = Number(req.params.songId);
  if (!playlist.songs.includes(songId)) playlist.songs.push(songId);
  await req.user.save();
  res.json(playlist);
});

router.delete("/playlists/:playlistId/songs/:songId", async (req, res) => {
  const playlist = req.user.playlists.id(req.params.playlistId);
  if (!playlist) return res.status(404).json({ message: "Playlist not found" });
  playlist.songs = playlist.songs.filter((songId) => songId !== Number(req.params.songId));
  await req.user.save();
  res.status(204).end();
});

router.post("/history/:songId", async (req, res) => {
  const songId = Number(req.params.songId);
  if (!Number.isInteger(songId)) return res.status(400).json({ message: "Invalid song ID" });
  req.user.playHistory.push({ songId, playedAt: new Date() });
  if (req.user.playHistory.length > 100) req.user.playHistory.splice(0, req.user.playHistory.length - 100);
  await req.user.save();
  res.status(204).end();
});

export default router;

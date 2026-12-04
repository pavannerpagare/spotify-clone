import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  name: { type: String, trim: true, maxlength: 80, default: "Music Lover" },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, select: false },
  favorites: [{ type: Number }],
  playlists: [{
    name: { type: String, required: true, trim: true, maxlength: 80 },
    songs: [{ type: Number }],
  }],
  playHistory: [{
    songId: { type: Number, required: true },
    playedAt: { type: Date, default: Date.now },
  }],
}, { timestamps: true });

export default mongoose.model("User", userSchema);

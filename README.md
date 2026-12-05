# Soundwave

A responsive music player built with React, Vite, Express, and MongoDB. Guest favorites and playlists are stored in the browser; signed-in users can sync their library across devices.

## Features

- Audio playback with seek, volume, shuffle, repeat, and keyboard shortcuts.
- Search the local catalog by track or artist.
- Like tracks and create/manage personal playlists.
- Optional account-based library sync with MongoDB.
- Responsive layout and accessible labels for player controls.

## Run locally

1. Install dependencies with `npm ci`.
2. Copy `.env.example` to `.env` and set `MONGO_URI` and a strong `JWT_SECRET`.
3. Start the client and API with `npm run dev`.
4. Open <http://localhost:5173>.

The API connects to MongoDB at startup. `npm start` serves the production build from `dist/`.

## Deploy to Render

The repository includes a Render Blueprint in `render.yaml`. Connect the repository to Render and deploy the Blueprint. Set `MONGO_URI` to a hosted MongoDB connection string and `CLIENT_URL` to the deployed site URL; Render generates `JWT_SECRET`.

The music catalog and its artwork are stored under `public/`, so Vite includes them in production builds. Only publish media you have permission to distribute.

## Project layout

```text
index.html                 Vite app shell
src/App.jsx                Player UI and interactions
src/data/songs.js          Music catalog
src/hooks/useLibrary.js    Auth and library API
server/                    Express API and MongoDB models
public/                    Images, audio, and other static assets
supabase/migrations/       Legacy schema files (not used by the current API)
```

This is an independent learning project and is not affiliated with Spotify.

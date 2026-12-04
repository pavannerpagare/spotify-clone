# Soundwave

A responsive, Spotify-inspired music player built with vanilla HTML, CSS, and JavaScript. It uses the HTML5 Audio API for playback and Supabase Auth/Postgres for optional account-based library sync.

## Features

- 🎧 Audio playback with seek, volume, shuffle, repeat, and keyboard shortcuts (`Space`, `Shift` + arrow keys, `/` to search).
- 🔎 Search the local catalog by track or artist.
- ❤️ Like tracks and create/manage personal playlists.
- ☁️ Optional Supabase sign-in to sync favorites, playlists, and listening history across devices; guest data stays in browser storage.
- 🌙 Sleep timer that pauses playback after 1–240 minutes, with a live countdown and one-click cancel.
- 🔊 Remembers the volume setting on the current device.
- 📱 Responsive layout and accessible labels for player controls.

## Run locally

This is a static web app using JavaScript modules; open it through a local HTTP server rather than `file://`.

```bash
python3 -m http.server 8000
```

Then visit <http://localhost:8000>. On Windows, `py -m http.server 8000` can be used instead.

## Supabase setup

The app's Supabase client is configured in `js/supabase-client.js`. To use your own backend, replace the project URL and **publishable/anon key** there. Never put a `service_role` key in browser code.

1. Create a Supabase project and enable email/password authentication.
2. Run the SQL migrations in `supabase/migrations/` in filename order using the Supabase SQL editor or Supabase CLI.
3. Set the local and deployed app URLs in Supabase Auth's allowed redirect/site URL settings.
4. Open the app and create an account. If email confirmation is enabled, confirm the address before signing in.
5. Test that two accounts cannot read one another's favorites, playlists, or listening history. The migrations enable Row Level Security and scope policies to the authenticated owner; keep those policies enabled.

The anon/publishable key is expected to be visible to browsers. Database security must come from RLS and least-privilege grants, not from hiding this key. Do not expose Supabase secrets in source control.

## Deploy

The app can be hosted as static files on GitHub Pages, Netlify, Vercel, or any static web host. Publish the repository root (or configure the host's publish directory accordingly), then verify the Supabase Auth redirect URLs and test guest and signed-in flows on the deployed HTTPS origin. Keep the existing relative paths intact when choosing a subdirectory deployment.

## Project layout

```text
index.html                 App shell and player UI
style.css                  Main responsive theme
sleep-timer.css            Sleep timer and player utility styles
js/app.js                  Player, rendering, navigation, and event wiring
js/auth.js                 Supabase authentication UI
js/data.js                 Guest storage and Supabase data access
js/sleep-timer.js          Sleep timer and local volume preference
js/songs.js                Local track catalog
supabase/migrations/       Database schema, RLS, and grants
songs/                     Local audio files
```

## Portfolio demo checklist

- Try guest mode, then like a track and create a playlist; refresh to verify local persistence.
- Sign in and verify favorites/playlists/listening history sync after refresh and on another browser.
- Search for a track, play it, seek, change volume, and test shuffle/repeat and keyboard shortcuts.
- Start a one-minute sleep timer and cancel it; start another and verify playback pauses at the end.
- Check the layout at mobile and desktop widths and inspect the browser console/network panel for failed assets.

This is an independent learning project and is not affiliated with Spotify. Use audio you have the right to distribute; keep copyrighted media out of public deployments unless you have permission.

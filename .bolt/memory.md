# Project memory

## Product intent & audience

- Standalone music player web app (plain HTML/CSS/JS, no build tooling or packages).
- Plays 11 local audio tracks from a `songs` folder; album art/image assets are also local.
- Audience appears casual/personal; not yet multi-device or multi-user.

## Brand personality & voice

- Not yet inferred; no explicit brand direction given.

## Visual design & UX direction

- Uses Font Awesome icons via public CDN (the app's only external dependency).
- Song cards with album art are the core UI pattern; includes liked-songs and playlist features.
- No framework styling system detected; custom CSS.

## Decisions, constraints & rationale

- Data persistence via browser local storage (liked songs, playlists) — chosen for simplicity, no backend.
- "Could not read package.json" error is benign: project has no package.json by design; tooling that expects one can be ignored.
- Deliberately service-independent: works fully offline except Font Awesome CDN.

## Open questions & assumptions

- Should persistence move to Supabase (playlists/likes stored online, per-user libraries, potential accounts)? Offered to user, awaiting decision.
- Assumption: local-storage persistence per device/browser is acceptable until user asks otherwise.
# `@regi_lpf/s2y-spotify`

Lightweight, zero-dependency public Spotify playlist scraper via Spotify embed SSR (`__NEXT_DATA__`), built for Node.js `>=18` without API keys, OAuth flows, or a Spotify Premium account.

## Installation

```bash
npm install @regi_lpf/s2y-spotify
```

## Usage

```js
const { parsePlaylistId, getPlaylist, getTracks } = require('@regi_lpf/s2y-spotify');

// Validate and extract a playlist ID from a Spotify URL or URI
const id = parsePlaylistId('https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M?si=example');
// -> '37i9dQZF1DXcBWIGoYBM5M'

// Fetch playlist name and tracks (accepts URL, URI, or bare playlist ID)
const playlist = await getPlaylist('https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M');
// -> {
//   name: "Today's Top Hits",
//   tracks: [{ track: '...', artist: '...', durationMs: 215000 }]
// }

// Fetch only the track list
const tracks = await getTracks('37i9dQZF1DXcBWIGoYBM5M');
```

Errors thrown by `getPlaylist` and `getTracks` attach a numeric `err.status` (`400` for invalid input, `404` for missing/private/non-playlist entities, or the upstream HTTP status such as `403`, `404`, `429`).

## Why Embed SSR & Engineering Trade-Offs

- **Spotify Developer Mode Policy:** Spotify's Developer Mode restrictions require an active Spotify Premium subscription for app owners and impose a 5-user sandbox cap for unapproved apps, blocking zero-config public migration tools from relying on standard Web API credentials.
- **Embed SSR vs. Undocumented GraphQL/TOTP Endpoints:** `@regi_lpf/s2y-spotify` fetches `https://open.spotify.com/embed/playlist/:id` and parses the server-rendered `<script id="__NEXT_DATA__">` JSON payload. This requires **1 HTTP GET**, zero credentials, and zero rotating client-bundle/TOTP secrets—providing high long-term maintainability for a single-maintainer project.
- **Known Scope & Limits:**
  - **Public playlists only:** Private or deleted playlists return an empty embed shell and reject with `status: 404`.
  - **100-track embed limit:** Spotify's embed SSR payload exposes up to the first **100 tracks** of a public playlist.

## Verification

Run syntax checks and the offline unit test suite (no network required):

```bash
npm run check
npm test
```

Optionally run the live integration check against Spotify:

```bash
LIVE_TEST=1 npm test
```

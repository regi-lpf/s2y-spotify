# `@regi_lpf/s2y-spotify`

Lightweight, zero-dependency public Spotify playlist scraper via Spotify Embed SSR (`__NEXT_DATA__`) for Node.js `>=18`, requiring no API credentials, OAuth flows, or a Spotify Premium subscription.

## Installation

```bash
npm install @regi_lpf/s2y-spotify
```

## API Reference

- **`parsePlaylistId(spotifyUrl)`** → `string | null`
  Extracts an alphanumeric playlist ID from standard, `/intl-xx/`, or `/embed/` Spotify playlist URLs and `spotify:playlist:<id>` URIs. Rejects bare IDs and non-playlist URLs (e.g. `/album/...`, `/track/...`).
- **`getPlaylist(idOrUrl, options?)`** → `Promise<{ name: string, tracks: Array<{ track: string, artist: string, durationMs: number | null }> }>`
  Fetches and parses a public playlist from a Spotify URL, URI, or bare alphanumeric playlist ID.
- **`getTracks(idOrUrl, options?)`** → `Promise<Array<{ track: string, artist: string, durationMs: number | null }>>`
  Convenience wrapper returning only `playlist.tracks`.
- **`parsePlaylist(html)`** → `{ name: string, tracks: Array<{ track: string, artist: string, durationMs: number | null }> } | null`
  Pure synchronous parser over raw Spotify embed HTML (`<script id="__NEXT_DATA__">`).
- **`options`**: `{ fetchImpl?: typeof globalThis.fetch, timeoutMs?: number }`
  Defaults to `globalThis.fetch` and a `10000` ms `AbortSignal.timeout`. Supports custom `fetchImpl` injection for offline tests.

```js
// CommonJS (ESM consumers can use: import * as s2ySpotify from '@regi_lpf/s2y-spotify')
const { parsePlaylistId, getPlaylist, getTracks } = require('@regi_lpf/s2y-spotify');

const id = parsePlaylistId('https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M?si=example');
const playlist = await getPlaylist(id);
// -> { name: "Today's Top Hits", tracks: [{ track: '...', artist: '...', durationMs: 215000 }] }

const tracks = await getTracks('37i9dQZF1DXcBWIGoYBM5M');
```

### Error Contract & Track Normalization

- **HTTP Status Errors:** Errors thrown by `getPlaylist` and `getTracks` attach numeric `err.status` (`400` for invalid input, `404` when embed `entity` is missing/private/non-playlist, or the upstream HTTP status such as `403`, `404`, `429`, `502`).
- **Normalization & Filtering:** Non-breaking spaces (`\u00a0`) are normalized to standard spaces. Podcast episodes (`spotify:episode:*`) and local files (`spotify:local:*`) are skipped, while regional `playable: false` tracks are retained so downstream consumers can still match them by title and artist.

## Module Layout

- `patterns.js`: Pure URL, `__NEXT_DATA__` JSON, and track-list parsers.
- `parser.js`: HTTP embed fetcher (`open.spotify.com/embed/playlist/:id`) and status-typed error handling.
- `index.js`: Public exports (`parsePlaylistId`, `parsePlaylist`, `getPlaylist`, `getTracks`).

## Engineering Trade-Offs & Scope

- **Spotify Developer Mode Policy:** Spotify requires an active Premium subscription for Developer Mode app owners and enforces a 5-user sandbox cap for unapproved apps, blocking zero-config public migration tools from relying on standard Web API credentials.
- **Embed SSR vs. Undocumented GraphQL/TOTP Endpoints:** Fetching `https://open.spotify.com/embed/playlist/:id` requires **1 HTTP GET**, zero credentials, and zero rotating client-bundle/TOTP secrets.
- **Known Scope & Limits:** Public playlists only (private/deleted playlists reject with `status: 404`) and up to **100 tracks** per playlist as exposed by Spotify's embed SSR payload.

## Verification

Run syntax checks and offline unit tests:

```bash
npm run check
npm test
```

Optionally run the live check against Spotify:

```bash
LIVE_TEST=1 npm test
```

© Reginaldo Filho ([@regi-lpf](https://github.com/regi-lpf)) · MIT License

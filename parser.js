const { parsePlaylistId, parsePlaylist } = require('./patterns');

const REQUEST_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.9'
};

/**
 * Resolve either a Spotify playlist URL/URI or a bare alphanumeric playlist ID.
 * @param {string} idOrUrl
 * @returns {string | null}
 */
function resolvePlaylistId(idOrUrl) {
  if (typeof idOrUrl !== 'string') return null;
  const trimmed = idOrUrl.trim();
  if (!trimmed) return null;

  return parsePlaylistId(trimmed) || (/^[a-zA-Z0-9]+$/.test(trimmed) ? trimmed : null);
}

/**
 * Create an Error instance with an HTTP status code attached.
 * @param {string} message
 * @param {number} status
 * @returns {Error & { status: number }}
 */
function createHttpError(message, status) {
  const err = new Error(message);
  err.status = status;
  return err;
}

/**
 * Fetch the public Spotify embed page HTML for a playlist.
 * @param {string} idOrUrl
 * @param {{ fetchImpl?: typeof globalThis.fetch, timeoutMs?: number }} [options]
 * @returns {Promise<string>}
 */
async function fetchEmbedHtml(idOrUrl, { fetchImpl = globalThis.fetch, timeoutMs = 10000 } = {}) {
  const id = resolvePlaylistId(idOrUrl);
  if (!id) {
    throw createHttpError('Invalid Spotify playlist ID or URL', 400);
  }

  const url = `https://open.spotify.com/embed/playlist/${encodeURIComponent(id)}`;
  const res = await fetchImpl(url, {
    headers: REQUEST_HEADERS,
    signal: AbortSignal.timeout(timeoutMs)
  });

  if (!res.ok) {
    throw createHttpError(`Spotify embed fetch failed with status ${res.status}`, res.status);
  }

  return await res.text();
}

/**
 * Fetch and parse a public Spotify playlist via embed SSR.
 * @param {string} idOrUrl
 * @param {{ fetchImpl?: typeof globalThis.fetch, timeoutMs?: number }} [options]
 * @returns {Promise<{ name: string, tracks: Array<{ track: string, artist: string, durationMs: number | null }> }>}
 */
async function fetchPlaylist(idOrUrl, options = {}) {
  const html = await fetchEmbedHtml(idOrUrl, options);
  const playlist = parsePlaylist(html);

  if (!playlist) {
    throw createHttpError('Spotify playlist not found or is private', 404);
  }

  return playlist;
}

/**
 * Fetch only the track list of a public Spotify playlist via embed SSR.
 * @param {string} idOrUrl
 * @param {{ fetchImpl?: typeof globalThis.fetch, timeoutMs?: number }} [options]
 * @returns {Promise<Array<{ track: string, artist: string, durationMs: number | null }>>}
 */
async function fetchTracks(idOrUrl, options = {}) {
  const playlist = await fetchPlaylist(idOrUrl, options);
  return playlist.tracks;
}

module.exports = {
  fetchPlaylist,
  fetchTracks
};

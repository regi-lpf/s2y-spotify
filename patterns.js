/**
 * Normalize whitespace and non-breaking spaces in scraped text fields.
 * @param {unknown} value
 * @returns {string}
 */
function normalizeText(value) {
  if (typeof value !== 'string') return '';
  return value.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * Extract an alphanumeric playlist ID from a Spotify playlist URL or URI.
 * Rejects non-playlist URLs and arbitrary strings without `playlist/<id>`.
 * @param {string} spotifyUrl
 * @returns {string | null}
 */
function parsePlaylistId(spotifyUrl) {
  if (typeof spotifyUrl !== 'string') return null;
  const trimmed = spotifyUrl.trim();
  const uriMatch = trimmed.match(/^spotify:playlist:([a-zA-Z0-9]+)$/);
  if (uriMatch) return uriMatch[1];

  const urlMatch = trimmed.match(/playlist\/([a-zA-Z0-9]+)/);
  return urlMatch ? urlMatch[1] : null;
}

/**
 * Extract and parse the Next.js `__NEXT_DATA__` JSON payload from embed HTML.
 * @param {string} html
 * @returns {object | null}
 */
function extractNextData(html) {
  if (typeof html !== 'string' || !html) return null;
  const match = html.match(/<script[^>]*\bid=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i);
  if (!match) return null;

  try {
    return JSON.parse(match[1].trim());
  } catch {
    return null;
  }
}

/**
 * Parse playlist metadata and track entries from Spotify embed SSR HTML.
 * @param {string} html
 * @returns {{ name: string, tracks: Array<{ track: string, artist: string, durationMs: number | null }> } | null}
 */
function parsePlaylist(html) {
  const data = extractNextData(html);
  const entity = data?.props?.pageProps?.state?.data?.entity;

  if (
    !entity ||
    typeof entity !== 'object' ||
    !Array.isArray(entity.trackList) ||
    (entity.type && entity.type !== 'playlist')
  ) {
    return null;
  }

  const name = normalizeText(entity.name ?? entity.title ?? '') || 'Spotify Playlist';
  const tracks = [];

  for (const item of entity.trackList) {
    if (!item || typeof item !== 'object') continue;

    // Exclude podcasts/local files, but keep unplayable/greyed-out regional tracks.
    if (typeof item.uri === 'string' && item.uri.length > 0 && !item.uri.startsWith('spotify:track:')) {
      continue;
    }

    const track = normalizeText(item.title ?? item.name ?? '');
    if (!track) continue;

    const artist = normalizeText(
      item.subtitle ??
        (Array.isArray(item.artists)
          ? item.artists
              .map((a) => a?.name)
              .filter(Boolean)
              .join(', ')
          : '')
    );

    const rawDuration = item.duration ?? item.duration_ms;
    const durationMs =
      typeof rawDuration === 'number' && Number.isFinite(rawDuration) && rawDuration >= 0
        ? Math.round(rawDuration)
        : null;

    tracks.push({ track, artist, durationMs });
  }

  return { name, tracks };
}

module.exports = {
  parsePlaylistId,
  extractNextData,
  parsePlaylist
};

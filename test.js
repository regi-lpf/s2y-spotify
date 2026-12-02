const assert = require('node:assert/strict');
const { parsePlaylistId, parsePlaylist, getPlaylist, getTracks } = require('./index');

const tests = [];

function test(name, fn) {
  tests.push({ name, fn });
}

function buildEmbedHtml(nextData) {
  return `<!DOCTYPE html>
<html>
  <head><title>Spotify</title></head>
  <body>
    <script id="__NEXT_DATA__" type="application/json">${JSON.stringify(nextData)}</script>
  </body>
</html>`;
}

// --- parsePlaylistId ---

test('parsePlaylistId extracts ID from standard, intl, embed URLs and URI', () => {
  assert.equal(
    parsePlaylistId('https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M?si=abc123'),
    '37i9dQZF1DXcBWIGoYBM5M'
  );
  assert.equal(
    parsePlaylistId('https://open.spotify.com/intl-pt/playlist/37i9dQZF1DXcBWIGoYBM5M'),
    '37i9dQZF1DXcBWIGoYBM5M'
  );
  assert.equal(
    parsePlaylistId('https://open.spotify.com/embed/playlist/37i9dQZF1DXcBWIGoYBM5M?utm_source=generator'),
    '37i9dQZF1DXcBWIGoYBM5M'
  );
  assert.equal(parsePlaylistId('spotify:playlist:37i9dQZF1DXcBWIGoYBM5M'), '37i9dQZF1DXcBWIGoYBM5M');
});

test('parsePlaylistId rejects non-playlist URLs, bare strings, empty strings, and non-strings', () => {
  assert.equal(parsePlaylistId('https://open.spotify.com/album/12345'), null);
  assert.equal(parsePlaylistId('https://open.spotify.com/track/12345'), null);
  assert.equal(parsePlaylistId('not-a-url'), null);
  assert.equal(parsePlaylistId('37i9dQZF1DXcBWIGoYBM5M'), null);
  assert.equal(parsePlaylistId(''), null);
  assert.equal(parsePlaylistId('   '), null);
  assert.equal(parsePlaylistId(null), null);
  assert.equal(parsePlaylistId(undefined), null);
  assert.equal(parsePlaylistId(123), null);
});

// --- parsePlaylist ---

test('parsePlaylist extracts name, normalizes NBSP, keeps unplayable tracks, skips episodes/locals/empty', () => {
  const html = buildEmbedHtml({
    props: {
      pageProps: {
        state: {
          data: {
            entity: {
              type: 'playlist',
              name: '  Road\u00a0Trip   Mix  ',
              trackList: [
                {
                  uri: 'spotify:track:111',
                  title: 'Track\u00a0One',
                  subtitle: 'Artist A,\u00a0Artist B',
                  duration: 215400.4
                },
                {
                  uri: 'spotify:track:222',
                  title: 'Greyed Out Track',
                  artists: [{ name: 'Regional Artist' }, { name: 'Featured Artist' }],
                  playability: { playable: false },
                  isPlayable: false
                },
                {
                  uri: 'spotify:episode:333',
                  title: 'Podcast Episode',
                  subtitle: 'Podcast Host',
                  duration: 1800000
                },
                {
                  uri: 'spotify:local:::file.mp3:120',
                  title: 'Local File',
                  subtitle: 'Unknown',
                  duration: 120000
                },
                {
                  uri: 'spotify:track:444',
                  title: '   ',
                  subtitle: 'Empty Title Artist',
                  duration: 100000
                }
              ]
            }
          }
        }
      }
    }
  });

  const parsed = parsePlaylist(html);
  assert.deepEqual(parsed, {
    name: 'Road Trip Mix',
    tracks: [
      {
        track: 'Track One',
        artist: 'Artist A, Artist B',
        durationMs: 215400
      },
      {
        track: 'Greyed Out Track',
        artist: 'Regional Artist, Featured Artist',
        durationMs: null
      }
    ]
  });
});

test('parsePlaylist falls back to entity.title when entity.name is absent and supports empty trackList', () => {
  const html = buildEmbedHtml({
    props: {
      pageProps: {
        state: {
          data: {
            entity: {
              title: 'Empty Mix',
              trackList: []
            }
          }
        }
      }
    }
  });

  assert.deepEqual(parsePlaylist(html), {
    name: 'Empty Mix',
    tracks: []
  });
});

test('parsePlaylist returns null on malformed JSON, missing script tag, entity: null, or non-playlist type', () => {
  assert.equal(parsePlaylist('<html><body>No data</body></html>'), null);
  assert.equal(parsePlaylist('<script id="__NEXT_DATA__">{not-json}</script>'), null);
  assert.equal(
    parsePlaylist(
      buildEmbedHtml({
        props: { pageProps: { state: { data: { entity: null } } } }
      })
    ),
    null
  );
  assert.equal(
    parsePlaylist(
      buildEmbedHtml({
        props: {
          pageProps: {
            state: {
              data: {
                entity: {
                  type: 'album',
                  name: 'Some Album',
                  trackList: [{ uri: 'spotify:track:1', title: 'Song', subtitle: 'Artist', duration: 1000 }]
                }
              }
            }
          }
        }
      })
    ),
    null
  );
});

// --- getPlaylist & getTracks (mocked fetchImpl) ---

test('getPlaylist fetches exact embed URL, headers, AbortSignal, and supports full URL and bare ID', async () => {
  const calls = [];
  const sampleHtml = buildEmbedHtml({
    props: {
      pageProps: {
        state: {
          data: {
            entity: {
              type: 'playlist',
              name: "Today's Top Hits",
              trackList: [
                {
                  uri: 'spotify:track:abc',
                  title: 'Sample Song',
                  subtitle: 'Sample Artist',
                  duration: 180000
                }
              ]
            }
          }
        }
      }
    }
  });

  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    return {
      ok: true,
      status: 200,
      text: async () => sampleHtml
    };
  };

  const fromUrl = await getPlaylist('https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M?si=xyz', {
    fetchImpl
  });
  const tracksFromBareId = await getTracks('37i9dQZF1DXcBWIGoYBM5M', { fetchImpl });

  assert.equal(calls.length, 2);
  for (const call of calls) {
    assert.equal(call.url, 'https://open.spotify.com/embed/playlist/37i9dQZF1DXcBWIGoYBM5M');
    assert.ok(call.init.headers['User-Agent']);
    assert.ok(call.init.headers.Accept);
    assert.ok(call.init.headers['Accept-Language']);
    assert.ok(call.init.signal instanceof AbortSignal);
  }

  assert.deepEqual(fromUrl, {
    name: "Today's Top Hits",
    tracks: [{ track: 'Sample Song', artist: 'Sample Artist', durationMs: 180000 }]
  });
  assert.deepEqual(tracksFromBareId, [
    { track: 'Sample Song', artist: 'Sample Artist', durationMs: 180000 }
  ]);
});

test('getPlaylist rejects invalid input with status 400 without calling fetch', async () => {
  let called = false;
  const fetchImpl = async () => {
    called = true;
    throw new Error('should not be called');
  };

  for (const invalidInput of ['', '   ', 'https://open.spotify.com/album/123']) {
    await assert.rejects(
      () => getPlaylist(invalidInput, { fetchImpl }),
      (err) => err instanceof Error && err.status === 400
    );
  }
  assert.equal(called, false);
});

test('getPlaylist preserves upstream HTTP error statuses (404, 403, 429)', async () => {
  for (const status of [404, 403, 429]) {
    const fetchImpl = async () => ({
      ok: false,
      status,
      text: async () => ''
    });

    await assert.rejects(
      () => getPlaylist('37i9dQZF1DXcBWIGoYBM5M', { fetchImpl }),
      (err) => err instanceof Error && err.status === status
    );
  }
});

test('getPlaylist rejects HTTP 200 with entity: null (private/deleted playlist) with status 404', async () => {
  const emptyShellHtml = buildEmbedHtml({
    props: { pageProps: { state: { data: { entity: null } } } }
  });
  const fetchImpl = async () => ({
    ok: true,
    status: 200,
    text: async () => emptyShellHtml
  });

  await assert.rejects(
    () => getTracks('37i9dQZF1DXcBWIGoYBM5M', { fetchImpl }),
    (err) => err instanceof Error && err.status === 404
  );
});

if (process.env.LIVE_TEST === '1') {
  test('LIVE: getPlaylist fetches a real public Spotify playlist', async () => {
    const playlist = await getPlaylist('https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M');
    assert.ok(typeof playlist.name === 'string' && playlist.name.length > 0);
    assert.ok(Array.isArray(playlist.tracks) && playlist.tracks.length > 0);
    assert.ok(typeof playlist.tracks[0].track === 'string' && playlist.tracks[0].track.length > 0);
  });
}

async function run() {
  let passed = 0;
  for (const { name, fn } of tests) {
    await fn();
    passed += 1;
    console.log(`PASS: ${name}`);
  }
  console.log(`\n${passed}/${tests.length} tests passed.`);
}

run().catch((err) => {
  console.error('FAIL:', err);
  process.exit(1);
});

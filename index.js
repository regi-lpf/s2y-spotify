const { parsePlaylistId, parsePlaylist } = require('./patterns');
const { fetchPlaylist, fetchTracks } = require('./parser');

module.exports = {
  parsePlaylistId,
  parsePlaylist,
  getPlaylist: fetchPlaylist,
  getTracks: fetchTracks
};

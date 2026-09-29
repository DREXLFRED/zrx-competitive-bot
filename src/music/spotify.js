// Spotify URLs are resolved by Lavalink's LavaSrc plugin.
// The bot does not download or rebroadcast Spotify's protected audio.
function isSpotifyUrl(value) {
  return /^https?:\/\/(open\.)?spotify\.com\//i.test(String(value || ""));
}

module.exports = { isSpotifyUrl };

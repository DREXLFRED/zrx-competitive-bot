// Kept as a small compatibility module so future music features can import a
// player abstraction without changing command files.
function getTrackDisplay(track) {
  if (!track) return "Nothing is playing";
  return `${track.title} — ${track.author}`;
}

module.exports = { getTrackDisplay };

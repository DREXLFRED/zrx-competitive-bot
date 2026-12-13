#!/bin/sh
# Wrapper Lavalink calls instead of yt-dlp.
#
# YouTube only accepts an audio stream URL a few seconds after it was issued
# (yt-dlp logs "Sleeping N seconds as required by the site" before its own
# downloads). Lavalink streams the URL the moment yt-dlp returns it, so
# YouTube answers 403. For playback calls (the ones selecting "bestaudio"),
# hold the result back for YTDLP_PLAYBACK_WAIT seconds first. Searches and
# lookups are passed through without delay.
out=$(/usr/local/bin/yt-dlp "$@")
status=$?

case " $* " in
  *" bestaudio "*) sleep "${YTDLP_PLAYBACK_WAIT:-5}" ;;
esac

printf '%s\n' "$out"
exit $status

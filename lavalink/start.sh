#!/bin/sh
# /home/lavalink is not writable, so point yt-dlp's cache somewhere that is.
export XDG_CACHE_HOME=/tmp/.cache

# YouTube blocks Railway's IPs ("Sign in to confirm you're not a bot"), so
# yt-dlp needs logged-in cookies. Paste a base64-encoded cookies.txt into the
# YTDLP_COOKIES_B64 variable. Without it an empty cookie file is used.
COOKIES=/tmp/yt-cookies.txt
if [ -n "$YTDLP_COOKIES_B64" ]; then
  echo "$YTDLP_COOKIES_B64" | base64 -d > "$COOKIES" && echo "yt-dlp: loaded YouTube cookies"
else
  echo "# Netscape HTTP Cookie File" > "$COOKIES"
  echo "yt-dlp: no YTDLP_COOKIES_B64 set, YouTube may block playback"
fi

# One-off yt-dlp self-test in verbose mode, printed to the logs with a
# [yt-dlp-debug] prefix: shows whether the PO token plugin loads, whether the
# bgutil-provider is reachable, and whether a real audio download gets a 403
# (--test fetches only the first few KB). Runs in the background so it doesn't
# delay Lavalink, on a copy of the cookies so it can't clobber the real file.
(
  sleep 5
  cp "$COOKIES" /tmp/yt-cookies-debug.txt
  timeout 120 yt-dlp -v \
    --plugin-dirs /opt/yt-dlp-plugins \
    --extractor-args "youtubepot-bgutilhttp:base_url=${POT_PROVIDER_URL:-http://bgutil-provider.railway.internal:4416}" \
    --cookies /tmp/yt-cookies-debug.txt \
    -f bestaudio --test -o "/tmp/ytdlp-selftest.%(ext)s" \
    "https://www.youtube.com/watch?v=dQw4w9WgXcQ" 2>&1 | sed 's/^/[yt-dlp-debug] /'
  echo "[yt-dlp-debug] self-test finished"
) &

# -Xmx caps the heap so Railway never kills the container for memory.
# ErrorFile prints a native crash report (hs_err) into the logs instead of a
# file nobody sees, so a silent crash shows its cause.
exec java -Xmx512m -XX:+ExitOnOutOfMemoryError -XX:ErrorFile=/dev/stderr -jar /opt/Lavalink/Lavalink.jar

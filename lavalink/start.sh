#!/bin/sh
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
exec java -jar /opt/Lavalink/Lavalink.jar

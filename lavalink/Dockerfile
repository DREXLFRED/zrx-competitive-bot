# Download yt-dlp in a small build stage, then copy only the binary into Lavalink.
FROM alpine:3.22 AS ytdlp
RUN apk add --no-cache curl ca-certificates \
    && curl -L --fail --retry 3 https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp \
       -o /usr/local/bin/yt-dlp \
    && chmod +x /usr/local/bin/yt-dlp \
    && /usr/local/bin/yt-dlp --version

FROM ghcr.io/lavalink-devs/lavalink:4.2.2

COPY --from=ytdlp /usr/local/bin/yt-dlp /usr/local/bin/yt-dlp
COPY application.yml /opt/Lavalink/application.yml

EXPOSE 2333

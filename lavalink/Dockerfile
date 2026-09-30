FROM debian:bookworm-slim AS tools

RUN apt-get update \
    && apt-get install -y --no-install-recommends curl ca-certificates unzip \
    && rm -rf /var/lib/apt/lists/*

# Standalone yt-dlp build: bundles its own Python, so it runs inside the
# Lavalink image (Ubuntu, no python3). The plain "yt-dlp" download is a
# Python zipapp and fails there, which Lavalink reports as
# "Something went wrong while looking up the track."
RUN curl -L --fail --retry 3 \
        https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_linux \
        -o /usr/local/bin/yt-dlp \
    && chmod +x /usr/local/bin/yt-dlp \
    && /usr/local/bin/yt-dlp --version

# yt-dlp needs a JavaScript runtime to solve YouTube's player challenges.
RUN curl -L --fail --retry 3 \
        https://github.com/denoland/deno/releases/latest/download/deno-x86_64-unknown-linux-gnu.zip \
        -o /tmp/deno.zip \
    && unzip /tmp/deno.zip -d /usr/local/bin \
    && chmod +x /usr/local/bin/deno \
    && /usr/local/bin/deno --version

# yt-dlp plugin that fetches YouTube PO tokens from the bgutil-provider
# service. Without a PO token YouTube returns 403 on audio streams.
RUN mkdir -p /opt/yt-dlp-plugins \
    && curl -L --fail --retry 3 \
        https://github.com/Brainicism/bgutil-ytdlp-pot-provider/releases/latest/download/bgutil-ytdlp-pot-provider.zip \
        -o /opt/yt-dlp-plugins/bgutil-ytdlp-pot-provider.zip

# Made executable here: the final image runs as a non-root user.
COPY yt-dlp-wait.sh /usr/local/bin/yt-dlp-wait
RUN chmod +x /usr/local/bin/yt-dlp-wait


FROM ghcr.io/lavalink-devs/lavalink:4.2.2

COPY --from=tools /usr/local/bin/yt-dlp /usr/local/bin/yt-dlp
COPY --from=tools /usr/local/bin/deno /usr/local/bin/deno
COPY --from=tools /opt/yt-dlp-plugins /opt/yt-dlp-plugins
COPY --from=tools /usr/local/bin/yt-dlp-wait /usr/local/bin/yt-dlp-wait

COPY application.yml /opt/Lavalink/application.yml
COPY start.sh /opt/Lavalink/start.sh

EXPOSE 2333

ENTRYPOINT ["sh", "/opt/Lavalink/start.sh"]

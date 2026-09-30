# ZRX Competitive Bot v2
## Current music backend

This build uses LavaSrc's direct **YouTube (yt-dlp)** source for YouTube search and playback. The Lavalink `youtube-source` 1.18.2 plugin is intentionally not loaded because its current YouTube clients can fail playback. Spotify links (tracks, albums, playlists) are enabled through LavaSrc: set `SPOTIFY_CLIENT_ID` and `SPOTIFY_CLIENT_SECRET` on the Lavalink service. Spotify metadata is matched to YouTube and played through yt-dlp, so YouTube playback must work for Spotify to work.

The Lavalink Docker image installs the standalone `yt-dlp` executable and the `deno` JavaScript runtime automatically at build time. No yt-dlp installation is required on Railway itself.


ZRX's Roblox Sniper Duels competitive bot plus a full Euphony-style Discord music player.

## Competitive

- Duel challenges / accept / decline / active
- Match reporting + proof
- Staff confirmation
- ELO, wins, losses, streaks
- Profiles, ranks, leaderboard and match history
- PostgreSQL persistence

## Music

The music UI is intentionally built around the style shown in the Euphony screenshots: a large player embed with artwork, progress, transport buttons, queue, player options, playlists, browse and settings controls.

Commands include:

- `/play search:`
- `/now-playing`
- `/queue`
- `/pause-unpause`
- `/next`
- `/previous`
- `/stop`
- `/shuffle`
- `/loop mode:`
- `/volume set:`
- `/seek seconds:`
- `/filter preset:`
- `/lyrics`
- `/247`
- `/join`
- `/disconnect`
- `/playlist create|list|add|play|delete`

### Sources

- YouTube / YouTube Music search and URLs
- Spotify track/album/playlist links through LavaSrc metadata mirroring to playable sources
- SoundCloud and other Lavalink sources can be enabled in the Lavalink config

Spotify support does not directly rebroadcast Spotify's protected audio. LavaSrc resolves Spotify metadata and mirrors tracks to a playable source.

## Project layout

```text
zrx-competitive-bot/
├── src/
│   ├── commands/
│   ├── database/
│   ├── music/
│   ├── deploy-commands.js
│   └── index.js
├── lavalink/
│   ├── application.yml
│   └── Dockerfile
├── package.json
└── .env.example
```

## Environment variables — bot

Copy `.env.example` and configure:

```text
DISCORD_TOKEN=
CLIENT_ID=
GUILD_ID=
OWNER_ID=
DATABASE_URL=
REQUIRE_PROOF=true

LAVALINK_HOST=
LAVALINK_PORT=2333
LAVALINK_PASSWORD=
LAVALINK_SECURE=false

SPOTIFY_CLIENT_ID=
SPOTIFY_CLIENT_SECRET=
```

## Railway deployment

Create two Railway services from the same GitHub repository:

### 1. ZRX Bot service

Deploy the repository normally. It uses:

```text
npm start
```

Add the bot variables above. `DATABASE_URL` can reference the Railway PostgreSQL service.

### 2. Lavalink service

Create another service from the same repository and set its root directory to:

```text
/lavalink
```

Railway will use:

```text
lavalink/Dockerfile
```

Set these variables on the Lavalink service:

```text
LAVALINK_PASSWORD=YOUR_STRONG_PASSWORD
SPOTIFY_CLIENT_ID=YOUR_SPOTIFY_CLIENT_ID
SPOTIFY_CLIENT_SECRET=YOUR_SPOTIFY_CLIENT_SECRET
```

Give Lavalink a public TCP/HTTP domain/port if the bot service cannot use Railway private networking. Then put that host/port into the bot service's `LAVALINK_HOST` and `LAVALINK_PORT` variables.

If you use Railway private networking, the bot can use the Lavalink service hostname provided by Railway instead of exposing Lavalink publicly.

## Discord permissions

The bot needs:

- View Channels
- Send Messages
- Embed Links
- Read Message History
- Connect
- Speak
- Use Voice Activity

The `GuildVoiceStates` intent is already enabled in the bot code.

## Register commands

After updating the GitHub repository, run:

```bash
npm install
npm run register
```

Railway can then run:

```bash
npm start
```

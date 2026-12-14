const { Shoukaku, Connectors } = require("shoukaku");
const { EmbedBuilder } = require("discord.js");

this.shoukaku.on("debug", (name, message) => {
  console.log(`[LAVALINK DEBUG] [${name}] ${message}`);
});

this.shoukaku.on("reconnecting", (name, reconnects, remaining) => {
  console.log(
    `[LAVALINK RECONNECTING] ${name} | Attempt: ${reconnects} | Remaining: ${remaining}`
  );
});

this.shoukaku.on("close", (name, code, reason) => {
  console.log(`[LAVALINK CLOSED] ${name} | Code: ${code} | Reason: ${reason}`);
});

const LOOP_MODES = ["off", "track", "queue"];

function formatDuration(ms) {
  if (!Number.isFinite(ms) || ms < 0) return "LIVE";
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function progressBar(position, duration, size = 18) {
  if (!duration || duration <= 0) return "🔴 LIVE";
  const ratio = Math.max(0, Math.min(1, position / duration));
  const filled = Math.round(ratio * size);
  return `${"━".repeat(filled)}●${"━".repeat(Math.max(0, size - filled))}`;
}

class ZRXMusicManager {
  constructor(client) {
    this.client = client;
    this.queues = new Map();
    this.joinLocks = new Map();

    const host = process.env.LAVALINK_HOST;
    const port = process.env.LAVALINK_PORT || "2333";
    const password = process.env.LAVALINK_PASSWORD || "change-me";
    const secure = String(process.env.LAVALINK_SECURE).toLowerCase() === "true";

    this.enabled = Boolean(host);

    if (!this.enabled) {
      console.warn("⚠️ Music disabled: LAVALINK_HOST is not configured.");
      return;
    }

    this.shoukaku = new Shoukaku(
      new Connectors.DiscordJS(client),
      [{ name: "ZRX-Lavalink", url: `${host}:${port}`, auth: password, secure }],
      {
        resume: true,
        resumeTimeout: 60,
        // Lavalink can take over a minute to boot after a redeploy; keep
        // retrying for ~5 minutes instead of giving up after 50 seconds.
        reconnectTries: 60,
        reconnectInterval: 5,
        restTimeout: 60,
        moveOnDisconnect: false
      }
    );

    this.shoukaku.on("ready", (name, resumed) => {
      console.log(`🎵 Lavalink node connected: ${name}${resumed ? " (session resumed)" : ""}`);
      // A fresh session means Lavalink restarted and every old player is gone
      // ("Session not found"). Drop them so the next /play starts clean.
      if (!resumed) this.resetAfterLavalinkRestart().catch(console.error);
    });
    this.shoukaku.on("error", (name, error) => console.error(`❌ Lavalink error [${name}]`, error));
    this.shoukaku.on("disconnect", (name, code, reason) => console.warn(`⚠️ Lavalink disconnected [${name}] ${code || ""} ${reason || ""}`));
  }

  state(guildId) {
    if (!this.queues.has(guildId)) {
      this.queues.set(guildId, {
        queue: [],
        history: [],
        current: null,
        loop: "off",
        volume: Number(process.env.MUSIC_DEFAULT_VOLUME || 70),
        autoplay: false,
        twentyFourSeven: false,
        player: null,
        playerEventsAttached: false,
        voiceChannelId: null,
        textChannelId: null,
        panelMessageId: null,
        lastActivity: Date.now(),
        autoDisconnectTimer: null,
        panelUpdateTimer: null,
        panelUpdateInFlight: false
      });
    }
    return this.queues.get(guildId);
  }

  assertReady() {
    if (!this.enabled || !this.shoukaku) {
      throw new Error("Music is not configured. Set LAVALINK_HOST in Railway.");
    }
    // nodeResolver only returns connected nodes. Lavalink takes a while to
    // boot after a redeploy, so say that instead of a cryptic Shoukaku error.
    if (!this.shoukaku.options.nodeResolver(this.shoukaku.nodes)) {
      throw new Error("The music server is still starting up. Try again in a minute.");
    }
  }

  async join(interaction) {
    this.assertReady();

    const voice = interaction.member?.voice?.channel;
    if (!voice) throw new Error("Join a voice channel first.");

    const guildId = interaction.guildId;
    const shardId = interaction.guild.shardId || 0;
    const state = this.state(guildId);
    state.voiceChannelId = voice.id;
    state.textChannelId = interaction.channelId;
    state.lastActivity = Date.now();

    // Prevent two simultaneous /play or /join interactions from racing and
    // both attempting to create the same Shoukaku voice connection.
    const existingJoin = this.joinLocks.get(guildId);
    if (existingJoin) return existingJoin;

    const joinPromise = (async () => {
      // Shoukaku v4 stores the authoritative player in shoukaku.players.
      // Do not rely only on our queue state: Discord/Shoukaku can still have
      // a player after our local state has been cleared.
      let player = state.player || this.shoukaku.players?.get(guildId) || null;

      if (player) {
        state.player = player;

        const existingChannelId =
          player.connection?.channelId ??
          player.voice?.channelId ??
          null;

        // If the bot is already in the requested channel, reuse the player.
        if (!existingChannelId || existingChannelId === voice.id) {
          if (!state.playerEventsAttached) {
            this.attachPlayerEvents(guildId, player);
            state.playerEventsAttached = true;
          }
          await player.setGlobalVolume(Math.max(0, Math.min(1000, state.volume)));
          this.cancelAutoDisconnect(state);
          return player;
        }

        // Shoukaku only supports one player/connection per guild. Leave the
        // old channel before creating a connection for the new channel.
        await this.shoukaku.leaveVoiceChannel(guildId).catch(() => {});
        state.player = null;
        state.voiceChannelId = null;
      }

      // There may be a connection object without a player after a partial
      // voice disconnect. Clean it up before trying to create another one.
      if (this.shoukaku.connections?.has?.(guildId)) {
        await this.shoukaku.leaveVoiceChannel(guildId).catch(() => {});
      }

      try {
        player = await this.shoukaku.joinVoiceChannel({
          guildId,
          channelId: voice.id,
          shardId
        });
      } catch (error) {
        // If Shoukaku reports an existing connection, recover the player it
        // created/retained internally instead of returning a false failure.
        const recovered = this.shoukaku.players?.get(guildId);
        if (recovered) {
          player = recovered;
        } else {
          throw error;
        }
      }

      state.player = player;
      state.voiceChannelId = voice.id;
      state.playerEventsAttached = true;
      await player.setGlobalVolume(Math.max(0, Math.min(1000, state.volume)));
      this.attachPlayerEvents(guildId, player);
      this.cancelAutoDisconnect(state);
      return player;
    })();

    this.joinLocks.set(guildId, joinPromise);
    try {
      return await joinPromise;
    } finally {
      if (this.joinLocks.get(guildId) === joinPromise) {
        this.joinLocks.delete(guildId);
      }
    }
  }

  attachPlayerEvents(guildId, player) {
    player.on("start", async (event) => {
      const state = this.state(guildId);
      state.lastActivity = Date.now();
      const track = state.current || event.track;

      if (state.textChannelId && track) {
        this.startPanelTicker(guildId);
        await this.updatePanel(guildId).catch(() => {});
      }
    });

    player.on("end", async (event) => {
      const state = this.state(guildId);
      if (!state.current) return;

      if (event.reason === "replaced") return;

      const finished = state.current;
      state.lastActivity = Date.now();
      // A track that failed to load is skipped, never looped, otherwise a
      // broken track would retry forever.
      const failed = event.reason === "loadFailed";

      if (state.loop === "track" && !failed) {
        await this.playCurrent(guildId).catch(console.error);
        return;
      }

      if (state.loop === "queue" && !failed) {
        state.history.push(finished);
        state.queue.push(finished);
      } else {
        state.history.push(finished);
      }

      state.current = state.queue.shift() || null;

      if (state.current) {
        await this.playCurrent(guildId).catch(console.error);
      } else {
        // No more music: stop the live panel updater and remove the player
        // instead of leaving a stale "Nothing is playing" panel behind.
        this.stopPanelTicker(state);
        await this.deletePanel(guildId);
        if (!state.twentyFourSeven) this.scheduleAutoDisconnect(guildId);
      }
    });

    // Lavalink sends "exception" followed by "end" (reason loadFailed) for the
    // same track. Only report it here; the "end" handler advances the queue,
    // so the next song isn't skipped as well.
    player.on("exception", async (event) => {
      console.error(`❌ Track exception in ${guildId}`, event.exception || event);
      const state = this.state(guildId);
      const cause = String(event.exception?.cause || event.exception?.message || "");
      const reason = /confirm you.re not a bot|cookies/i.test(cause)
        ? "YouTube blocked the server. The Lavalink YouTube cookies need adding or refreshing."
        : event.exception?.message || "Playback failed.";
      const title = event.track?.info?.title || state.current?.title || "that track";
      await this.sendNotice(guildId, `⚠️ Couldn't play **${title}**: ${reason}`);
    });

    // Lavalink keeps a "stuck" track loaded, so advancing the queue here left
    // it playing with no panel. Stop it and let the "end" handler move the
    // queue on. The stuck threshold is 30s (application.yml) so slow YouTube
    // starts don't count as stuck.
    player.on("stuck", async (event) => {
      console.warn(`⚠️ Track stuck in ${guildId}`, event);
      await player.stopTrack().catch(console.error);
    });

    player.on("closed", () => {
      const state = this.state(guildId);
      this.stopPanelTicker(state);
      if (state.player === player) state.player = null;
      state.playerEventsAttached = false;
    });
  }

  async resolve(query, searchPrefix = "ytsearch") {
    this.assertReady();
    const node = this.shoukaku.options.nodeResolver(this.shoukaku.nodes);
    const identifier = isUrl(query) ? query : `${searchPrefix}:${query}`;
    const result = await node.rest.resolve(identifier);

    if (!result) return { loadType: "empty", data: [] };
    return result;
  }

  // Spotify search for /play autocomplete. Discord drops autocomplete
  // responses after 3 seconds, so this has a hard timeout and a short cache
  // (every keystroke fires a new autocomplete request).
  async searchSpotify(query, limit = 25) {
    const key = query.trim().toLowerCase();
    const cached = this.searchCache?.get(key);
    if (cached && cached.expires > Date.now()) return cached.tracks;

    const timeout = new Promise((_, reject) =>
      setTimeout(() => reject(new Error("Spotify search timed out")), 2500).unref?.()
    );
    const result = await Promise.race([this.resolve(query, "spsearch"), timeout]);
    const tracks = result.loadType === "search" ? (result.data || []).slice(0, limit) : [];

    if (!this.searchCache) this.searchCache = new Map();
    if (this.searchCache.size > 500) this.searchCache.clear();
    this.searchCache.set(key, { tracks, expires: Date.now() + 5 * 60 * 1000 });
    return tracks;
  }

  normaliseTrack(track, requestedBy) {
    const info = track.info || {};
    // yt-dlp tracks come without artwork; YouTube serves thumbnails by video ID.
    const isYouTube = /youtu\.?be/i.test(info.uri || "") && /^[\w-]{11}$/.test(info.identifier || "");
    if (!info.artworkUrl && isYouTube) {
      info.artworkUrl = `https://i.ytimg.com/vi/${info.identifier}/hqdefault.jpg`;
    }
    return {
      encoded: track.encoded,
      identifier: info.identifier,
      title: info.title || "Unknown title",
      author: info.author || "Unknown artist",
      duration: Number(info.length || 0),
      artworkUrl: info.artworkUrl || null,
      uri: info.uri || null,
      isStream: Boolean(info.isStream),
      requestedBy: requestedBy?.id || requestedBy || null
    };
  }

  async addQuery(guildId, query, requestedBy) {
    const result = await this.resolve(query);
    const type = result.loadType;

    if (type === "error") {
      // Lavalink's message is generic; the real reason is in `cause`.
      console.error("❌ Lavalink load failed", { query, ...result.data });
      throw new Error(result.data?.message || "Lavalink could not load that track.");
    }

    let rawTracks = [];
    let playlistName = null;

    if (type === "track" && result.data) rawTracks = [result.data];
    // A typed search returns several matches; only queue the best one.
    if (type === "search" && result.data) rawTracks = result.data.slice(0, 1);
    if (type === "playlist" && result.data) {
      playlistName = result.data.info?.name || null;
      rawTracks = result.data.tracks || [];
    }

    if (!rawTracks.length) throw new Error("No playable tracks were found.");

    const state = this.state(guildId);
    const tracks = rawTracks.map(t => this.normaliseTrack(t, requestedBy));
    state.queue.push(...tracks);
    state.lastActivity = Date.now();

    return { tracks, playlistName };
  }

  async start(guildId) {
    const state = this.state(guildId);
    if (!state.player || state.current || !state.queue.length) return;
    state.current = state.queue.shift();
    await this.playCurrent(guildId);
  }

  async playCurrent(guildId) {
    const state = this.state(guildId);
    if (!state.current || !state.player) return;
    state.lastActivity = Date.now();
    await state.player.playTrack({ track: { encoded: state.current.encoded } });
    await state.player.setGlobalVolume(state.volume);
    if (state.panelMessageId) this.startPanelTicker(guildId);
    await this.updatePanel(guildId).catch(() => {});
  }

  async skip(guildId) {
    const state = this.state(guildId);
    if (!state.player) return false;
    if (state.loop === "track") state.loop = "off";
    await state.player.stopTrack();
    return true;
  }

  async previous(guildId) {
    const state = this.state(guildId);
    if (!state.player) return false;
    const previous = state.history.pop();
    if (!previous) return false;
    if (state.current) state.queue.unshift(state.current);
    state.current = previous;
    await this.playCurrent(guildId);
    return true;
  }

  async stop(guildId) {
    const state = this.state(guildId);
    state.queue = [];
    state.history = [];
    state.current = null;
    state.loop = "off";
    state.autoplay = false;
    if (state.player) await state.player.stopTrack().catch(() => {});
    await this.deletePanel(guildId);
    await this.disconnect(guildId);
  }

  async disconnect(guildId) {
    const state = this.state(guildId);
    this.cancelAutoDisconnect(state);
    this.stopPanelTicker(state);

    // Use Shoukaku's authoritative player map as well as our local state so
    // a stale connection cannot survive a manual Discord disconnect.
    const hasPlayer = Boolean(state.player || this.shoukaku?.players?.get(guildId));
    const hasConnection = Boolean(this.shoukaku?.connections?.has?.(guildId));
    if (this.shoukaku && (hasPlayer || hasConnection)) {
      await this.shoukaku.leaveVoiceChannel(guildId).catch(() => {});
    }

    state.player = null;
    state.playerEventsAttached = false;
    state.voiceChannelId = null;
    state.current = null;
  }

  scheduleAutoDisconnect(guildId) {
    const state = this.state(guildId);
    this.cancelAutoDisconnect(state);
    const seconds = Number(process.env.MUSIC_AUTODISCONNECT_SECONDS || 60);
    state.autoDisconnectTimer = setTimeout(async () => {
      const fresh = this.state(guildId);
      if (!fresh.twentyFourSeven && !fresh.current && !fresh.queue.length) {
        await this.disconnect(guildId);
      }
    }, Math.max(10, seconds) * 1000);
    state.autoDisconnectTimer.unref?.();
  }

  cancelAutoDisconnect(state) {
    if (state.autoDisconnectTimer) clearTimeout(state.autoDisconnectTimer);
    state.autoDisconnectTimer = null;
  }

  async setVolume(guildId, volume) {
    const state = this.state(guildId);
    state.volume = Math.max(0, Math.min(1000, Number(volume)));
    if (state.player) await state.player.setGlobalVolume(state.volume);
  }

  async setLoop(guildId, mode) {
    const state = this.state(guildId);
    if (!LOOP_MODES.includes(mode)) throw new Error("Loop must be off, track, or queue.");
    state.loop = mode;
  }

  async setFilter(guildId, preset) {
    const state = this.state(guildId);
    if (!state.player) throw new Error("Nothing is playing.");

    const presets = {
      off: {},
      bass: { equalizer: [
        { band: 0, gain: 0.18 }, { band: 1, gain: 0.14 }, { band: 2, gain: 0.10 },
        { band: 3, gain: 0.06 }, { band: 4, gain: 0.02 }
      ] },
      rock: { equalizer: [
        { band: 0, gain: 0.12 }, { band: 1, gain: 0.08 }, { band: 2, gain: 0.03 },
        { band: 5, gain: 0.08 }, { band: 7, gain: 0.12 }, { band: 9, gain: 0.10 },
        { band: 11, gain: 0.08 }, { band: 13, gain: 0.04 }
      ] },
      nightcore: { timescale: { speed: 1.15, pitch: 1.10, rate: 1.0 } },
      vaporwave: { timescale: { speed: 0.82, pitch: 0.82, rate: 1.0 } },
      karaoke: { karaoke: { level: 1.0, monoLevel: 1.0, filterBand: 220, filterWidth: 100 } }
    };

    if (!presets[preset]) throw new Error(`Unknown filter. Use: ${Object.keys(presets).join(", ")}`);
    await state.player.setFilters(presets[preset]);
    state.filter = preset;
  }

  startPanelTicker(guildId) {
    const state = this.state(guildId);
    this.stopPanelTicker(state);

    // Discord message edits are rate-limited, so update twice per second is
    // intentionally avoided. Two-second updates keep the progress bar live
    // without hammering Discord's API.
    state.panelUpdateTimer = setInterval(async () => {
      const fresh = this.state(guildId);
      if (!fresh.current || !fresh.panelMessageId) return;
      if (fresh.panelUpdateInFlight) return;

      fresh.panelUpdateInFlight = true;
      try {
        await this.updatePanel(guildId);
      } catch {
        // A deleted/invalid panel is handled by updatePanel.
      } finally {
        fresh.panelUpdateInFlight = false;
      }
    }, 2000);

    state.panelUpdateTimer.unref?.();
  }

  stopPanelTicker(state) {
    if (state?.panelUpdateTimer) clearInterval(state.panelUpdateTimer);
    if (state) {
      state.panelUpdateTimer = null;
      state.panelUpdateInFlight = false;
    }
  }

  async deletePanel(guildId) {
    const state = this.state(guildId);
    this.stopPanelTicker(state);

    if (!state.panelMessageId || !state.textChannelId) {
      state.panelMessageId = null;
      return;
    }

    const guild = this.client.guilds.cache.get(guildId);
    const channel = guild?.channels.cache.get(state.textChannelId);

    if (channel?.isTextBased()) {
      const message = await channel.messages.fetch(state.panelMessageId).catch(() => null);
      if (message) await message.delete().catch(() => {});
    }

    state.panelMessageId = null;
  }

  async resetAfterLavalinkRestart() {
    for (const [guildId, state] of this.queues) {
      if (!state.player && !state.current) continue;
      await this.shoukaku.leaveVoiceChannel(guildId).catch(() => {});
      state.player = null;
      state.playerEventsAttached = false;
      state.voiceChannelId = null;
      state.current = null;
      state.queue = [];
      await this.deletePanel(guildId);
      await this.sendNotice(guildId, "⚠️ The music server restarted, so the queue was cleared. Use `/play` to start again.");
    }
  }

  async sendNotice(guildId, content, deleteAfterMs = 20000) {
    const state = this.state(guildId);
    const channel = this.client.guilds.cache.get(guildId)?.channels.cache.get(state.textChannelId);
    if (!channel?.isTextBased()) return;
    const message = await channel.send({ content }).catch(() => null);
    if (message) setTimeout(() => message.delete().catch(() => {}), deleteAfterMs).unref?.();
  }

  async setPanelMessage(guildId, message) {
    const state = this.state(guildId);
    state.panelMessageId = message.id;
    state.textChannelId = message.channelId;
    await this.updatePanel(guildId, message);
    if (state.current) this.startPanelTicker(guildId);
  }

  buildPanel(guildId) {
    const state = this.state(guildId);
    const track = state.current;

    const embed = new EmbedBuilder()
      .setTitle("🎵 ZRX MUSIC")
      .setColor(0x5865F2)
      .setFooter({ text: "ZRX Music • Lavalink" });

    if (!track) {
      embed.setDescription("**Nothing is playing**\n\nUse `/play` to search YouTube or play a Spotify/SoundCloud/YouTube link.");
      return embed;
    }

    const position = state.player?.position || 0;
    const duration = track.duration;
    embed
      .setDescription(`### ${track.title}\n**${track.author}**\n\n\`${progressBar(position, duration)}\` **${formatDuration(position)} / ${formatDuration(duration)}**`)
      .addFields(
        { name: "Queue", value: `${state.queue.length} track${state.queue.length === 1 ? "" : "s"}`, inline: true },
        { name: "Loop", value: state.loop === "off" ? "Off" : state.loop === "track" ? "Track" : "Queue", inline: true },
        { name: "Volume", value: `${state.volume}%`, inline: true }
      );

    if (track.artworkUrl) embed.setImage(track.artworkUrl);
    return embed;
  }

  async updatePanel(guildId, messageOverride = null) {
    const state = this.state(guildId);
    if (!state.textChannelId) return;

    const guild = this.client.guilds.cache.get(guildId);
    if (!guild) return;
    const channel = guild.channels.cache.get(state.textChannelId);
    if (!channel?.isTextBased()) return;

    let message = messageOverride;
    if (!message && state.panelMessageId) {
      message = await channel.messages.fetch(state.panelMessageId).catch(() => null);
    }

    if (!message) {
      // The player message may have been manually deleted. Clear its ID so
      // the next /play can create a fresh single panel.
      state.panelMessageId = null;
      return false;
    }

    const { buildPlayerComponents } = require("./playerPanel");
    await message.edit({
      content: "",
      embeds: [this.buildPanel(guildId)],
      components: buildPlayerComponents(guildId, state)
    });
    return true;
  }

  getState(guildId) {
    return this.state(guildId);
  }
}

module.exports = { ZRXMusicManager, formatDuration };

require("dotenv").config();

const fs = require("fs");
const path = require("path");
const {
  Client,
  Collection,
  GatewayIntentBits,
  Events,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  EmbedBuilder
} = require("discord.js");
const { initDatabase, query } = require("./database/db");
const { ZRXMusicManager } = require("./music/manager");
const { buildPlayerComponents } = require("./music/playerPanel");

if (!process.env.DISCORD_TOKEN) throw new Error("DISCORD_TOKEN is missing.");
if (!process.env.CLIENT_ID) throw new Error("CLIENT_ID is missing.");
if (!process.env.GUILD_ID) throw new Error("GUILD_ID is missing.");
if (!process.env.OWNER_ID) throw new Error("OWNER_ID is missing.");
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is missing.");

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildVoiceStates
  ]
});

client.commands = new Collection();
const commandsPath = path.join(__dirname, "commands");
for (const file of fs.readdirSync(commandsPath).filter(f => f.endsWith(".js"))) {
  const command = require(path.join(commandsPath, file));
  client.commands.set(command.data.name, command);
}

client.music = new ZRXMusicManager(client);

client.once(Events.ClientReady, c => {
  console.log(`✅ ZRX bot online as ${c.user.tag}`);
  console.log(`🎵 Music system: ${client.music.enabled ? "enabled" : "waiting for LAVALINK_HOST"}`);
});

client.on(Events.InteractionCreate, async interaction => {
  try {
    if (interaction.isAutocomplete()) {
      const command = client.commands.get(interaction.commandName);
      if (command?.autocomplete) await command.autocomplete(interaction);
      return;
    }

    if (interaction.isChatInputCommand()) {
      const command = client.commands.get(interaction.commandName);
      if (!command) return;
      await command.execute(interaction);
      return;
    }

    if (interaction.isButton()) {
      await handleButton(interaction);
      return;
    }

    if (interaction.isStringSelectMenu()) {
      await handleSelect(interaction);
    }
  } catch (error) {
    console.error("Interaction error", error);
    const response = { content: "❌ Something went wrong while handling that interaction.", ephemeral: true };
    if (interaction.replied || interaction.deferred) await interaction.followUp(response).catch(() => {});
    else await interaction.reply(response).catch(() => {});
  }
});

async function ensureMusicControl(interaction, guildId) {
  if (!guildId || guildId !== interaction.guildId) throw new Error("Invalid music session.");
  const state = client.music.getState(guildId);
  if (!state.player) throw new Error("The music player is not connected.");
  return state;
}

async function handleButton(interaction) {
  const parts = interaction.customId.split(":");
  if (parts[0] !== "zrx") return;
  const action = parts[1];
  const guildId = parts[2];
  if (guildId !== interaction.guildId) return interaction.reply({ content: "❌ This player belongs to another server.", ephemeral: true });

  const state = client.music.getState(guildId);

  if (action === "shuffle") {
    for (let i = state.queue.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [state.queue[i], state.queue[j]] = [state.queue[j], state.queue[i]];
    }
    await interaction.deferUpdate();
    await client.music.updatePanel(guildId, interaction.message);
    return;
  }

  if (action === "previous") {
    await interaction.deferUpdate();
    const ok = await client.music.previous(guildId);
    await client.music.updatePanel(guildId, interaction.message);
    if (!ok) await interaction.followUp({ content: "❌ There is no previous track.", ephemeral: true });
    return;
  }

  if (action === "pause") {
    await ensureMusicControl(interaction, guildId);
    await state.player.setPaused(!state.player.paused);
    await interaction.deferUpdate();
    await client.music.updatePanel(guildId, interaction.message);
    return;
  }

  if (action === "skip") {
    await ensureMusicControl(interaction, guildId);
    await interaction.deferUpdate();
    await client.music.skip(guildId);
    await client.music.updatePanel(guildId, interaction.message).catch(() => {});
    return;
  }

  if (action === "queue") {
    const lines = [];
    if (state.current) lines.push(`**Now:** 🎵 ${state.current.title} — ${state.current.author}`);
    state.queue.slice(0, 15).forEach((t, i) => lines.push(`**${i + 1}.** ${t.title} — ${t.author}`));
    if (!lines.length) lines.push("The queue is empty.");
    return interaction.reply({
      embeds: [new EmbedBuilder().setTitle("📋 ZRX QUEUE").setDescription(lines.join("\n")).setColor(0x5865F2)],
      ephemeral: true
    });
  }

  if (action === "playlist") {
    const result = await query(`SELECT id, name FROM music_playlists WHERE guild_id = $1 AND owner_id = $2 ORDER BY name ASC LIMIT 25`, [guildId, interaction.user.id]);
    if (!result.rows.length) return interaction.reply({ content: "🎧 You don't have playlists yet. Use `/playlist create` first.", ephemeral: true });
    const menu = new StringSelectMenuBuilder()
      .setCustomId(`zrx:playlist-select:${guildId}:${interaction.user.id}`)
      .setPlaceholder("Choose a playlist to load")
      .addOptions(result.rows.map(p => ({ label: p.name.slice(0, 100), value: String(p.id), emoji: "🎧" })));
    return interaction.reply({ content: "🎧 Select a playlist:", components: [new ActionRowBuilder().addComponents(menu)], ephemeral: true });
  }

  if (action === "browse") {
    return interaction.reply({
      content: "🔎 **Browse**\nUse `/play search:` to search YouTube/YouTube Music, or paste a YouTube/Spotify link.\n\nTry `/lyrics`, `/queue`, `/playlist list`, `/filter`, and `/247` too.",
      ephemeral: true
    });
  }

  if (action === "settings") {
    return interaction.reply({
      content: "⚙️ **Player settings**\n`/volume set:` • `/filter preset:` • `/loop mode:` • `/247`\n\nThe player panel stays live while the music session is running.",
      ephemeral: true
    });
  }
}

async function handleSelect(interaction) {
  const parts = interaction.customId.split(":");
  if (parts[0] !== "zrx") return;
  const action = parts[1];
  const guildId = parts[2];
  if (guildId !== interaction.guildId) return interaction.reply({ content: "❌ Invalid music session.", ephemeral: true });

  if (action === "options") {
    const value = interaction.values[0];
    const state = client.music.getState(guildId);

    if (value === "stop") {
      await client.music.stop(guildId);
      await interaction.update({ embeds: [client.music.buildPanel(guildId)], components: buildPlayerComponents(guildId, state) });
      return;
    }
    if (value === "loop_off" || value === "loop_track" || value === "loop_queue") {
      await client.music.setLoop(guildId, value.replace("loop_", ""));
    } else if (value === "autoplay") {
      state.autoplay = !state.autoplay;
    } else if (value === "247") {
      state.twentyFourSeven = !state.twentyFourSeven;
      if (!state.twentyFourSeven && !state.current && !state.queue.length) client.music.scheduleAutoDisconnect(guildId);
    }
    await interaction.update({ embeds: [client.music.buildPanel(guildId)], components: buildPlayerComponents(guildId, state) });
    return;
  }

  if (action === "playlist-select") {
    const ownerId = parts[3];
    if (ownerId !== interaction.user.id) return interaction.reply({ content: "❌ That playlist menu belongs to another user.", ephemeral: true });
    const playlistId = Number(interaction.values[0]);
    const result = await query(`SELECT * FROM music_playlist_tracks WHERE playlist_id = $1 ORDER BY position ASC`, [playlistId]);
    if (!result.rows.length) return interaction.update({ content: "❌ That playlist is empty.", components: [] });

    const state = client.music.getState(guildId);
    state.queue.push(...result.rows.map(t => ({
      encoded: t.encoded,
      title: t.title,
      author: t.author,
      duration: Number(t.duration),
      artworkUrl: t.artwork_url,
      uri: t.uri,
      requestedBy: interaction.user.id
    })));

    if (!state.current && state.player) await client.music.start(guildId);
    await interaction.update({ content: `🎧 Loaded **${result.rows.length} tracks**.`, components: [] });
    await client.music.updatePanel(guildId);
  }
}

(async () => {
  await initDatabase();
  await client.login(process.env.DISCORD_TOKEN);
})();

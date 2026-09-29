const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const { query } = require("../database/db");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("playlist")
    .setDescription("Manage your ZRX music playlists.")
    .addSubcommand(s => s.setName("create").setDescription("Create a playlist.").addStringOption(o => o.setName("name").setDescription("Playlist name").setMaxLength(80).setRequired(true)))
    .addSubcommand(s => s.setName("list").setDescription("List your playlists."))
    .addSubcommand(s => s.setName("delete").setDescription("Delete a playlist.").addStringOption(o => o.setName("name").setDescription("Playlist name").setRequired(true)))
    .addSubcommand(s => s.setName("add").setDescription("Add the current track to a playlist.").addStringOption(o => o.setName("name").setDescription("Playlist name").setRequired(true)))
    .addSubcommand(s => s.setName("play").setDescription("Play a saved playlist.").addStringOption(o => o.setName("name").setDescription("Playlist name").setRequired(true))),

  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const name = interaction.options.getString("name")?.trim();
    const guildId = interaction.guildId;
    const userId = interaction.user.id;

    if (sub === "create") {
      try {
        await query(`INSERT INTO music_playlists (guild_id, owner_id, name) VALUES ($1, $2, $3)`, [guildId, userId, name]);
        return interaction.reply(`🎧 Created playlist **${name}**.`);
      } catch (error) {
        if (error.code === "23505") return interaction.reply({ content: "❌ You already have a playlist with that name.", ephemeral: true });
        throw error;
      }
    }

    if (sub === "list") {
      const result = await query(`
        SELECT p.name, COUNT(t.id)::int AS tracks
        FROM music_playlists p
        LEFT JOIN music_playlist_tracks t ON t.playlist_id = p.id
        WHERE p.guild_id = $1 AND p.owner_id = $2
        GROUP BY p.id ORDER BY p.name ASC
      `, [guildId, userId]);
      if (!result.rows.length) return interaction.reply("🎧 You don't have any playlists yet. Use `/playlist create name:` to make one.");
      const lines = result.rows.map(p => `**${p.name}** — ${p.tracks} track${p.tracks === 1 ? "" : "s"}`);
      return interaction.reply({ embeds: [new EmbedBuilder().setTitle("🎧 YOUR ZRX PLAYLISTS").setDescription(lines.join("\n")).setColor(0x5865F2)] });
    }

    const playlistResult = await query(`SELECT * FROM music_playlists WHERE guild_id = $1 AND owner_id = $2 AND LOWER(name) = LOWER($3)`, [guildId, userId, name]);
    if (!playlistResult.rows.length) return interaction.reply({ content: "❌ Playlist not found. Use `/playlist list` to see your playlists.", ephemeral: true });
    const playlist = playlistResult.rows[0];

    if (sub === "delete") {
      await query(`DELETE FROM music_playlists WHERE id = $1`, [playlist.id]);
      return interaction.reply(`🗑️ Deleted playlist **${playlist.name}**.`);
    }

    if (sub === "add") {
      const state = interaction.client.music.getState(guildId);
      if (!state.current) return interaction.reply({ content: "❌ Nothing is playing.", ephemeral: true });
      const positionResult = await query(`SELECT COALESCE(MAX(position), -1) + 1 AS next_position FROM music_playlist_tracks WHERE playlist_id = $1`, [playlist.id]);
      const position = Number(positionResult.rows[0].next_position);
      const t = state.current;
      await query(`
        INSERT INTO music_playlist_tracks (playlist_id, position, encoded, title, author, duration, artwork_url, uri)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      `, [playlist.id, position, t.encoded, t.title, t.author, t.duration, t.artworkUrl, t.uri]);
      return interaction.reply(`💾 Added **${t.title}** to **${playlist.name}**.`);
    }

    if (sub === "play") {
      const voice = interaction.member?.voice?.channel;
      if (!voice) return interaction.reply({ content: "❌ Join a voice channel first.", ephemeral: true });
      const tracksResult = await query(`SELECT * FROM music_playlist_tracks WHERE playlist_id = $1 ORDER BY position ASC`, [playlist.id]);
      if (!tracksResult.rows.length) return interaction.reply({ content: "❌ That playlist is empty.", ephemeral: true });

      await interaction.deferReply();
      try {
        await interaction.client.music.join(interaction);
        const state = interaction.client.music.getState(guildId);
        state.queue.push(...tracksResult.rows.map(t => ({
          encoded: t.encoded,
          title: t.title,
          author: t.author,
          duration: Number(t.duration),
          artworkUrl: t.artwork_url,
          uri: t.uri,
          requestedBy: userId
        })));
        await interaction.client.music.start(guildId);
        const { buildPlayerComponents } = require("../music/playerPanel");
        const message = await interaction.editReply({
          content: `🎧 Loaded **${playlist.name}** with **${tracksResult.rows.length} tracks**.`,
          embeds: [interaction.client.music.buildPanel(guildId)],
          components: buildPlayerComponents(guildId, state)
        });
        await interaction.client.music.setPanelMessage(guildId, message);
      } catch (error) {
        return interaction.editReply(`❌ ${error.message}`);
      }
    }
  }
};

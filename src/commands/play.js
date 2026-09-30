const { SlashCommandBuilder } = require("discord.js");
const { buildPlayerComponents } = require("../music/playerPanel");
const { formatDuration } = require("../music/manager");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("play")
    .setDescription("Search and play music in your voice channel.")
    .addStringOption(o => o
      .setName("search")
      .setDescription("Song, artist, YouTube URL, YouTube Music URL, or Spotify URL")
      .setRequired(true)
      .setAutocomplete(true)),

  async autocomplete(interaction) {
    const value = interaction.options.getString("search") || "";
    if (!value || value.length < 2 || /^https?:\/\//i.test(value)) {
      return interaction.respond([]);
    }

    const manager = interaction.client.music;
    if (!manager?.enabled) return interaction.respond([]);

    try {
      // Spotify search is fast enough for Discord's 3 second autocomplete
      // window. Picking a result submits its Spotify URL, which LavaSrc
      // then matches to YouTube for playback.
      const tracks = await manager.searchSpotify(value);
      return interaction.respond(tracks
        .filter(t => t.info?.uri && t.info.uri.length <= 100)
        .map(t => {
          const suffix = ` [${formatDuration(Number(t.info.length || 0))}]`;
          const label = `${t.info.title || "Unknown"} – ${t.info.author || "Unknown"}`;
          return {
            name: label.slice(0, 100 - suffix.length) + suffix,
            value: t.info.uri
          };
        }));
    } catch (error) {
      console.warn("⚠️ /play autocomplete failed:", error.message);
      return interaction.respond([]).catch(() => {});
    }
  },

  async execute(interaction) {
    const manager = interaction.client.music;

    if (!manager?.enabled) {
      return interaction.reply({
        content: "❌ Music is not configured yet. Add the Lavalink variables in Railway.",
        ephemeral: true
      });
    }

    const query = interaction.options.getString("search");
    const restricted = process.env.MUSIC_TEXT_CHANNEL_ID;

    if (restricted && interaction.channelId !== restricted) {
      return interaction.reply({
        content: `❌ Music is restricted to <#${restricted}>.`,
        ephemeral: true
      });
    }

    await interaction.deferReply();

    try {
      await manager.join(interaction);

      const result = await manager.addQuery(
        interaction.guildId,
        query,
        interaction.user
      );

      await manager.start(interaction.guildId);

      const state = manager.getState(interaction.guildId);

      const added = result.tracks.length === 1
        ? `🎵 Added **${result.tracks[0].title}** by **${result.tracks[0].author}** to the queue.`
        : `🎵 Added **${result.tracks.length} tracks**${result.playlistName ? ` from **${result.playlistName}**` : ""} to the queue.`;

      // /play always returns a small queue confirmation. The large player
      // is a separate persistent message, so adding another song never
      // creates another large player.
      await interaction.editReply({
        content: added,
        embeds: [],
        components: []
      });

      // Reuse the existing player if this guild already has one.
      let panelExists = false;

      if (state.panelMessageId) {
        panelExists = await manager.updatePanel(interaction.guildId);
      }

      // If there isn't a player message yet, create exactly one.
      if (!panelExists && state.current) {
        const panelMessage = await interaction.channel.send({
          embeds: [manager.buildPanel(interaction.guildId)],
          components: buildPlayerComponents(interaction.guildId, state)
        });

        await manager.setPanelMessage(interaction.guildId, panelMessage);
      }

      // Keep the queue confirmation from cluttering the channel.
      setTimeout(() => {
        interaction.deleteReply().catch(() => {});
      }, 6000);
    } catch (error) {
      console.error(error);
      return interaction.editReply(`❌ ${error.message || "Could not play that."}`);
    }
  }
};

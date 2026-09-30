const { SlashCommandBuilder } = require("discord.js");
const { buildPlayerComponents } = require("../music/playerPanel");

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
      const result = await manager.resolve(value);
      const tracks = (result.data || []).slice(0, 10);
      return interaction.respond(tracks.map(t => ({
        name: `${t.info?.title || "Unknown"} — ${t.info?.author || "Unknown"}`.slice(0, 100),
        value: (t.info?.uri || t.info?.identifier || value).slice(0, 100)
      })));
    } catch {
      return interaction.respond([]);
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

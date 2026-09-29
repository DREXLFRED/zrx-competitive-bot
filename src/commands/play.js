const { SlashCommandBuilder } = require("discord.js");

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
    if (!manager?.enabled) return interaction.reply({ content: "❌ Music is not configured yet. Add the Lavalink variables in Railway.", ephemeral: true });

    const query = interaction.options.getString("search");
    const restricted = process.env.MUSIC_TEXT_CHANNEL_ID;
    if (restricted && interaction.channelId !== restricted) {
      return interaction.reply({ content: `❌ Music is restricted to <#${restricted}>.`, ephemeral: true });
    }

    await interaction.deferReply();

    try {
      const player = await manager.join(interaction);
      const result = await manager.addQuery(interaction.guildId, query, interaction.user);
      await manager.start(interaction.guildId);

      const state = manager.getState(interaction.guildId);
      const embed = manager.buildPanel(interaction.guildId);
      const { buildPlayerComponents } = require("../music/playerPanel");

      const added = result.tracks.length === 1
        ? `🎵 Added **${result.tracks[0].title}** by **${result.tracks[0].author}** to the queue.`
        : `🎵 Added **${result.tracks.length} tracks**${result.playlistName ? ` from **${result.playlistName}**` : ""} to the queue.`;

      const message = await interaction.editReply({
        content: added,
        embeds: [embed],
        components: buildPlayerComponents(interaction.guildId, state)
      });

      await manager.setPanelMessage(interaction.guildId, message);
      void player;
    } catch (error) {
      console.error(error);
      return interaction.editReply(`❌ ${error.message || "Could not play that."}`);
    }
  }
};

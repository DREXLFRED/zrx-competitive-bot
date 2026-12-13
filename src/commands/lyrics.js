const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
module.exports = {
  data: new SlashCommandBuilder().setName("lyrics").setDescription("Find lyrics for the current track."),
  async execute(interaction) {
    const state = interaction.client.music.getState(interaction.guildId);
    if (!state.current) return interaction.reply({ content: "❌ Nothing is playing.", ephemeral: true });
    await interaction.deferReply();
    try {
      const params = new URLSearchParams({ track_name: state.current.title, artist_name: state.current.author });
      const res = await fetch(`https://lrclib.net/api/get?${params}`);
      if (!res.ok) throw new Error("Lyrics not found.");
      const data = await res.json();
      const lyrics = data.syncedLyrics || data.plainLyrics;
      if (!lyrics) throw new Error("Lyrics not found.");
      const safe = lyrics.length > 3800 ? `${lyrics.slice(0, 3800)}\n…` : lyrics;
      return interaction.editReply({ embeds: [new EmbedBuilder().setTitle(`🎤 ${state.current.title}`).setDescription(safe).setColor(0x5865F2)] });
    } catch (error) {
      return interaction.editReply(`❌ ${error.message}`);
    }
  }
};

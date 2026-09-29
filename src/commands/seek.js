const { SlashCommandBuilder } = require("discord.js");
module.exports = {
  data: new SlashCommandBuilder().setName("seek").setDescription("Seek within the current track.")
    .addIntegerOption(o => o.setName("seconds").setDescription("Position in seconds").setMinValue(0).setRequired(true)),
  async execute(interaction) {
    const state = interaction.client.music.getState(interaction.guildId);
    if (!state.player || !state.current) return interaction.reply({ content: "❌ Nothing is playing.", ephemeral: true });
    const seconds = interaction.options.getInteger("seconds");
    if (state.current.duration && seconds * 1000 > state.current.duration) return interaction.reply({ content: "❌ That position is past the end of the track.", ephemeral: true });
    await state.player.seekTo(seconds * 1000);
    await interaction.client.music.updatePanel(interaction.guildId);
    return interaction.reply({ content: `⏩ Seeked to **${seconds}s**.`, ephemeral: true });
  }
};

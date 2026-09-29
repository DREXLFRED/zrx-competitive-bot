const { SlashCommandBuilder } = require("discord.js");
module.exports = {
  data: new SlashCommandBuilder().setName("next").setDescription("Skip to the next track."),
  async execute(interaction) {
    const state = interaction.client.music.getState(interaction.guildId);
    if (!state.current) return interaction.reply({ content: "❌ Nothing is playing.", ephemeral: true });
    await interaction.client.music.skip(interaction.guildId);
    return interaction.reply({ content: "⏭️ Skipped.", ephemeral: true });
  }
};

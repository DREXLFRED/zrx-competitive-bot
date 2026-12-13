const { SlashCommandBuilder } = require("discord.js");
module.exports = {
  data: new SlashCommandBuilder().setName("247").setDescription("Toggle 24/7 voice mode."),
  async execute(interaction) {
    const state = interaction.client.music.getState(interaction.guildId);
    state.twentyFourSeven = !state.twentyFourSeven;
    if (!state.twentyFourSeven && !state.current && !state.queue.length) interaction.client.music.scheduleAutoDisconnect(interaction.guildId);
    await interaction.client.music.updatePanel(interaction.guildId);
    return interaction.reply({ content: `🌙 24/7 mode is now **${state.twentyFourSeven ? "ON" : "OFF"}**.`, ephemeral: true });
  }
};

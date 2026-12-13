const { SlashCommandBuilder } = require("discord.js");
module.exports = {
  data: new SlashCommandBuilder().setName("pause-unpause").setDescription("Pause or resume music."),
  async execute(interaction) {
    const manager = interaction.client.music;
    const state = manager.getState(interaction.guildId);
    if (!state.player || !state.current) return interaction.reply({ content: "❌ Nothing is playing.", ephemeral: true });
    await state.player.setPaused(!state.player.paused);
    await manager.updatePanel(interaction.guildId);
    return interaction.reply({ content: state.player.paused ? "⏸️ Paused." : "▶️ Resumed.", ephemeral: true });
  }
};

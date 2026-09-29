const { SlashCommandBuilder } = require("discord.js");
module.exports = {
  data: new SlashCommandBuilder().setName("shuffle").setDescription("Shuffle the current queue."),
  async execute(interaction) {
    const state = interaction.client.music.getState(interaction.guildId);
    for (let i = state.queue.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [state.queue[i], state.queue[j]] = [state.queue[j], state.queue[i]];
    }
    await interaction.client.music.updatePanel(interaction.guildId);
    return interaction.reply({ content: `🔀 Shuffled **${state.queue.length}** queued tracks.`, ephemeral: true });
  }
};

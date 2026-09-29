const { SlashCommandBuilder } = require("discord.js");
module.exports = {
  data: new SlashCommandBuilder().setName("stop").setDescription("Stop music and clear the queue."),
  async execute(interaction) {
    await interaction.client.music.stop(interaction.guildId);
    return interaction.reply({ content: "⏹️ Music stopped and the queue was cleared.", ephemeral: true });
  }
};

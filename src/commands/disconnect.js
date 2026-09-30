const { SlashCommandBuilder } = require("discord.js");
module.exports = {
  data: new SlashCommandBuilder().setName("disconnect").setDescription("Disconnect the music bot."),
  async execute(interaction) {
    await interaction.client.music.deletePanel(interaction.guildId);
    await interaction.client.music.disconnect(interaction.guildId);
    return interaction.reply({ content: "👋 Disconnected from voice.", ephemeral: true });
  }
};

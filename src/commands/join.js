const { SlashCommandBuilder } = require("discord.js");
module.exports = {
  data: new SlashCommandBuilder().setName("join").setDescription("Join your current voice channel."),
  async execute(interaction) {
    try {
      await interaction.client.music.join(interaction);
      return interaction.reply({ content: "🔊 Joined your voice channel.", ephemeral: true });
    } catch (error) {
      return interaction.reply({ content: `❌ ${error.message}`, ephemeral: true });
    }
  }
};

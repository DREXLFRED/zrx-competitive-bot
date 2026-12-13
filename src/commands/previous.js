const { SlashCommandBuilder } = require("discord.js");
module.exports = {
  data: new SlashCommandBuilder().setName("previous").setDescription("Play the previous track."),
  async execute(interaction) {
    const ok = await interaction.client.music.previous(interaction.guildId);
    return interaction.reply({ content: ok ? "⏮️ Playing the previous track." : "❌ There is no previous track.", ephemeral: true });
  }
};

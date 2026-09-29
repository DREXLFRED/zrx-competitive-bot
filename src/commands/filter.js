const { SlashCommandBuilder } = require("discord.js");
module.exports = {
  data: new SlashCommandBuilder().setName("filter").setDescription("Apply an audio preset.")
    .addStringOption(o => o.setName("preset").setDescription("Audio preset").setRequired(true).addChoices(
      { name: "Off", value: "off" }, { name: "Bass Boost", value: "bass" }, { name: "Rock", value: "rock" },
      { name: "Nightcore", value: "nightcore" }, { name: "Vaporwave", value: "vaporwave" }, { name: "Karaoke", value: "karaoke" }
    )),
  async execute(interaction) {
    const preset = interaction.options.getString("preset");
    try {
      await interaction.client.music.setFilter(interaction.guildId, preset);
      return interaction.reply({ content: `🎚️ Filter set to **${preset}**.`, ephemeral: true });
    } catch (error) {
      return interaction.reply({ content: `❌ ${error.message}`, ephemeral: true });
    }
  }
};

const { SlashCommandBuilder } = require("discord.js");
module.exports = {
  data: new SlashCommandBuilder().setName("volume").setDescription("Set music volume.")
    .addIntegerOption(o => o.setName("set").setDescription("Volume percent").setMinValue(0).setMaxValue(200).setRequired(true)),
  async execute(interaction) {
    const volume = interaction.options.getInteger("set");
    await interaction.client.music.setVolume(interaction.guildId, volume);
    await interaction.client.music.updatePanel(interaction.guildId);
    return interaction.reply({ content: `🔊 Volume set to **${volume}%**.`, ephemeral: true });
  }
};

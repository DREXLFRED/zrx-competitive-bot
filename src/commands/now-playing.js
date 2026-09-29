const { SlashCommandBuilder } = require("discord.js");
const { buildPlayerComponents } = require("../music/playerPanel");

module.exports = {
  data: new SlashCommandBuilder().setName("now-playing").setDescription("Show the ZRX music player."),
  async execute(interaction) {
    const manager = interaction.client.music;
    if (!manager?.enabled) return interaction.reply({ content: "❌ Music is not configured.", ephemeral: true });
    const state = manager.getState(interaction.guildId);
    state.textChannelId = interaction.channelId;
    const message = await interaction.reply({
      embeds: [manager.buildPanel(interaction.guildId)],
      components: buildPlayerComponents(interaction.guildId, state),
      fetchReply: true
    });
    await manager.setPanelMessage(interaction.guildId, message);
  }
};

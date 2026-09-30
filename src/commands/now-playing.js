const { SlashCommandBuilder } = require("discord.js");
const { buildPlayerComponents } = require("../music/playerPanel");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("now-playing")
    .setDescription("Show the ZRX music player."),

  async execute(interaction) {
    const manager = interaction.client.music;

    if (!manager?.enabled) {
      return interaction.reply({
        content: "❌ Music is not configured.",
        ephemeral: true
      });
    }

    const state = manager.getState(interaction.guildId);
    state.textChannelId = interaction.channelId;

    // Never create a second player message in the same guild.
    if (state.panelMessageId) {
      const updated = await manager.updatePanel(interaction.guildId);
      if (updated) {
        return interaction.reply({
          content: "🎵 The ZRX Music player is already active in this channel.",
          ephemeral: true
        });
      }
    }

    const message = await interaction.channel.send({
      embeds: [manager.buildPanel(interaction.guildId)],
      components: buildPlayerComponents(interaction.guildId, state)
    });

    await manager.setPanelMessage(interaction.guildId, message);

    return interaction.reply({
      content: "🎵 Music player opened.",
      ephemeral: true
    });
  }
};

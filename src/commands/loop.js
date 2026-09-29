const { SlashCommandBuilder } = require("discord.js");
module.exports = {
  data: new SlashCommandBuilder().setName("loop").setDescription("Set the loop mode.")
    .addStringOption(o => o.setName("mode").setDescription("Loop mode").setRequired(true).addChoices(
      { name: "Off", value: "off" }, { name: "Current track", value: "track" }, { name: "Queue", value: "queue" }
    )),
  async execute(interaction) {
    const mode = interaction.options.getString("mode");
    await interaction.client.music.setLoop(interaction.guildId, mode);
    await interaction.client.music.updatePanel(interaction.guildId);
    return interaction.reply({ content: `🔁 Loop set to **${mode}**.`, ephemeral: true });
  }
};

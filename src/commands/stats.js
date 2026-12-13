const { SlashCommandBuilder } = require("discord.js");
const profile = require("./profile");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("stats")
    .setDescription("View ZRX competitive stats.")
    .addUserOption(o => o.setName("user").setDescription("Player to view").setRequired(false)),
  async execute(interaction) {
    return profile.execute(interaction);
  }
};

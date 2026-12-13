const { SlashCommandBuilder } = require("discord.js");
const { ensurePlayer } = require("../database/db");
const { rankFromElo } = require("../utils");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("rank")
    .setDescription("View a player's ZRX rank.")
    .addUserOption(o => o.setName("user").setDescription("Player to view").setRequired(false)),

  async execute(interaction) {
    const user = interaction.options.getUser("user") || interaction.user;
    const player = await ensurePlayer(interaction.guildId, user.id, user.username);

    return interaction.reply(
      `🎯 **${user.username}**\n` +
      `Rank: **${rankFromElo(player.elo)}**\n` +
      `ELO: **${player.elo}**`
    );
  }
};

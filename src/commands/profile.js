const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const { ensurePlayer } = require("../database/db");
const { rankFromElo } = require("../utils");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("profile")
    .setDescription("View a ZRX competitive profile.")
    .addUserOption(o => o.setName("user").setDescription("Player to view").setRequired(false)),

  async execute(interaction) {
    const user = interaction.options.getUser("user") || interaction.user;
    const player = await ensurePlayer(interaction.guildId, user.id, user.username);

    const total = Number(player.wins) + Number(player.losses);
    const winRate = total ? ((Number(player.wins) / total) * 100).toFixed(1) : "0.0";

    const embed = new EmbedBuilder()
      .setTitle("🎯 ZRX PLAYER PROFILE")
      .setThumbnail(user.displayAvatarURL())
      .addFields(
        { name: "Player", value: `${user}`, inline: true },
        { name: "Rank", value: rankFromElo(player.elo), inline: true },
        { name: "ELO", value: `${player.elo}`, inline: true },
        { name: "Matches", value: `${total}`, inline: true },
        { name: "Wins", value: `${player.wins}`, inline: true },
        { name: "Losses", value: `${player.losses}`, inline: true },
        { name: "Win Rate", value: `${winRate}%`, inline: true },
        { name: "Win Streak", value: `🔥 ${player.streak}`, inline: true }
      );

    return interaction.reply({ embeds: [embed] });
  }
};

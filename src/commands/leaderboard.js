const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const { query } = require("../database/db");
const { rankFromElo } = require("../utils");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("leaderboard")
    .setDescription("Show the ZRX competitive leaderboard."),

  async execute(interaction) {
    const result = await query(`
      SELECT * FROM players
      WHERE guild_id = $1
      ORDER BY elo DESC, wins DESC
      LIMIT 20
    `, [interaction.guildId]);

    if (!result.rows.length) return interaction.reply("No competitive players have been recorded yet.");

    const lines = result.rows.map((p, i) =>
      `**${i + 1}.** <@${p.user_id}> — **${p.elo} ELO** — ${rankFromElo(p.elo)} — ${p.wins}W/${p.losses}L`
    );

    const embed = new EmbedBuilder()
      .setTitle("🏆 ZRX COMPETITIVE LADDER")
      .setDescription(lines.join("\n"))
      .setFooter({ text: "ZRX Sniper Duels" });

    return interaction.reply({ embeds: [embed] });
  }
};

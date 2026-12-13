const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const { query } = require("../database/db");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("matchhistory")
    .setDescription("View recent ZRX matches.")
    .addUserOption(o => o.setName("user").setDescription("Player to view").setRequired(false)),

  async execute(interaction) {
    const user = interaction.options.getUser("user") || interaction.user;

    const result = await query(`
      SELECT * FROM matches
      WHERE guild_id = $1
      AND status = 'confirmed'
      AND (challenger_id = $2 OR opponent_id = $2)
      ORDER BY confirmed_at DESC
      LIMIT 10
    `, [interaction.guildId, user.id]);

    if (!result.rows.length) return interaction.reply(`No confirmed matches found for ${user}.`);

    const lines = result.rows.map(m => {
      const won = m.winner_id === user.id;
      const opponent = m.challenger_id === user.id ? m.opponent_id : m.challenger_id;
      return `${won ? "✅" : "❌"} **#${m.id}** vs <@${opponent}> — ${m.score || "N/A"}`;
    });

    const embed = new EmbedBuilder()
      .setTitle(`📜 Match History — ${user.username}`)
      .setDescription(lines.join("\n"));

    return interaction.reply({ embeds: [embed] });
  }
};

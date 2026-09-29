const { SlashCommandBuilder } = require("discord.js");
const { query, ensurePlayer } = require("../database/db");
const { isAdmin } = require("../utils");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("adminmatch")
    .setDescription("ZRX staff match administration.")
    .addSubcommand(s => s.setName("cancel").setDescription("Cancel a match.")
      .addIntegerOption(o => o.setName("match_id").setDescription("Match ID").setRequired(true)))
    .addSubcommand(s => s.setName("resetelo").setDescription("Reset a player's ELO to 1000.")
      .addUserOption(o => o.setName("user").setDescription("Player").setRequired(true)))
    .addSubcommand(s => s.setName("setelo").setDescription("Set a player's ELO.")
      .addUserOption(o => o.setName("user").setDescription("Player").setRequired(true))
      .addIntegerOption(o => o.setName("elo").setDescription("New ELO").setMinValue(0).setMaxValue(5000).setRequired(true))),

  async execute(interaction) {
    if (!isAdmin(interaction)) {
      return interaction.reply({ content: "❌ You need Manage Server permission.", ephemeral: true });
    }

    const sub = interaction.options.getSubcommand();

    if (sub === "cancel") {
      const id = interaction.options.getInteger("match_id");
      const result = await query(
        `UPDATE matches SET status = 'cancelled' WHERE id = $1 AND guild_id = $2 RETURNING id`,
        [id, interaction.guildId]
      );
      if (!result.rows.length) return interaction.reply({ content: "❌ Match not found.", ephemeral: true });
      return interaction.reply(`🛑 Match **#${id}** cancelled.`);
    }

    const user = interaction.options.getUser("user");
    await ensurePlayer(interaction.guildId, user.id, user.username);

    if (sub === "resetelo") {
      await query(`UPDATE players SET elo = 1000, updated_at = NOW() WHERE guild_id = $1 AND user_id = $2`, [interaction.guildId, user.id]);
      return interaction.reply(`🔄 ${user}'s ELO has been reset to **1000**.`);
    }

    if (sub === "setelo") {
      const elo = interaction.options.getInteger("elo");
      await query(`UPDATE players SET elo = $1, updated_at = NOW() WHERE guild_id = $2 AND user_id = $3`, [elo, interaction.guildId, user.id]);
      return interaction.reply(`🎯 ${user}'s ELO is now **${elo}**.`);
    }
  }
};

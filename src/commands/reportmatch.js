const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const { query } = require("../database/db");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("reportmatch")
    .setDescription("Report the result of a ZRX duel.")
    .addIntegerOption(o => o.setName("match_id").setDescription("Match ID").setRequired(true))
    .addUserOption(o => o.setName("winner").setDescription("Winner of the match").setRequired(true))
    .addStringOption(o => o.setName("score").setDescription("Final score, e.g. 10-7").setRequired(true))
    .addAttachmentOption(o => o.setName("proof").setDescription("Screenshot/video proof").setRequired(false)),

  async execute(interaction) {
    const id = interaction.options.getInteger("match_id");
    const winner = interaction.options.getUser("winner");
    const score = interaction.options.getString("score");
    const proof = interaction.options.getAttachment("proof");

    const result = await query(
      `SELECT * FROM matches WHERE id = $1 AND guild_id = $2`,
      [id, interaction.guildId]
    );

    if (!result.rows.length) return interaction.reply({ content: "❌ Match not found.", ephemeral: true });

    const match = result.rows[0];

    if (![match.challenger_id, match.opponent_id].includes(interaction.user.id)) {
      return interaction.reply({ content: "❌ Only players in the match can report it.", ephemeral: true });
    }

    if (match.status !== "active") {
      return interaction.reply({ content: `❌ Match must be active. Current status: ${match.status}.`, ephemeral: true });
    }

    if (![match.challenger_id, match.opponent_id].includes(winner.id)) {
      return interaction.reply({ content: "❌ Winner must be one of the two players.", ephemeral: true });
    }

    const loserId = winner.id === match.challenger_id ? match.opponent_id : match.challenger_id;

    if (process.env.REQUIRE_PROOF !== "false" && !proof) {
      return interaction.reply({ content: "❌ Proof is required for match reports. Attach a screenshot or video.", ephemeral: true });
    }

    await query(`
      UPDATE matches
      SET status = 'reported',
          winner_id = $1,
          loser_id = $2,
          score = $3,
          proof_url = $4,
          reported_at = NOW()
      WHERE id = $5
    `, [winner.id, loserId, score, proof?.url || null, id]);

    const embed = new EmbedBuilder()
      .setTitle("📋 ZRX MATCH REPORTED")
      .addFields(
        { name: "Match", value: `#${id}`, inline: true },
        { name: "Winner", value: `<@${winner.id}>`, inline: true },
        { name: "Score", value: score, inline: true },
        { name: "Status", value: "🟠 Awaiting confirmation", inline: true },
        { name: "Reported By", value: `<@${interaction.user.id}>`, inline: true }
      );

    if (proof?.url) embed.addFields({ name: "Proof", value: `[Open attachment](${proof.url})` });

    return interaction.reply({ embeds: [embed] });
  }
};

const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const { query } = require("../database/db");
const { calculateElo } = require("../utils");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("confirmmatch")
    .setDescription("Confirm a reported ZRX match and update ELO.")
    .addIntegerOption(o => o.setName("match_id").setDescription("Match ID").setRequired(true)),

  async execute(interaction) {
    if (!interaction.memberPermissions?.has("ManageGuild") && interaction.user.id !== process.env.OWNER_ID) {
      return interaction.reply({ content: "❌ You need Manage Server permission to confirm matches.", ephemeral: true });
    }

    const id = interaction.options.getInteger("match_id");
    const result = await query(`SELECT * FROM matches WHERE id = $1 AND guild_id = $2`, [id, interaction.guildId]);

    if (!result.rows.length) return interaction.reply({ content: "❌ Match not found.", ephemeral: true });

    const match = result.rows[0];

    if (match.status !== "reported") {
      return interaction.reply({ content: `❌ Match #${id} is not awaiting confirmation.`, ephemeral: true });
    }

    const client = await require("../database/db").pool.connect();

    try {
      await client.query("BEGIN");

      const players = await client.query(`
        SELECT * FROM players
        WHERE guild_id = $1 AND user_id IN ($2, $3)
        FOR UPDATE
      `, [interaction.guildId, match.winner_id, match.loser_id]);

      if (players.rows.length !== 2) throw new Error("Both players must have profiles.");

      const winner = players.rows.find(p => p.user_id === match.winner_id);
      const loser = players.rows.find(p => p.user_id === match.loser_id);
      const elo = calculateElo(winner.elo, loser.elo);

      const newStreak = Number(winner.streak) + 1;

      await client.query(`
        UPDATE players
        SET elo = $1, wins = wins + 1, streak = $2, updated_at = NOW()
        WHERE guild_id = $3 AND user_id = $4
      `, [elo.winner, newStreak, interaction.guildId, winner.user_id]);

      await client.query(`
        UPDATE players
        SET elo = $1, losses = losses + 1, streak = 0, updated_at = NOW()
        WHERE guild_id = $2 AND user_id = $3
      `, [elo.loser, interaction.guildId, loser.user_id]);

      await client.query(`
        UPDATE matches
        SET status = 'confirmed', confirmed_at = NOW()
        WHERE id = $1
      `, [id]);

      await client.query("COMMIT");

      const embed = new EmbedBuilder()
        .setTitle("🏆 ZRX MATCH CONFIRMED")
        .setDescription(`Match **#${id}** has been confirmed and ELO has been updated.`)
        .addFields(
          { name: "Winner", value: `<@${winner.user_id}>`, inline: true },
          { name: "ELO", value: `${winner.elo} → **${elo.winner}** (+${elo.winnerChange})`, inline: true },
          { name: "Loser", value: `<@${loser.user_id}>`, inline: true },
          { name: "ELO", value: `${loser.elo} → **${elo.loser}** (${elo.loserChange})`, inline: true }
        );

      return interaction.reply({ embeds: [embed] });
    } catch (error) {
      await client.query("ROLLBACK");
      console.error(error);
      return interaction.reply({ content: "❌ Could not confirm the match.", ephemeral: true });
    } finally {
      client.release();
    }
  }
};

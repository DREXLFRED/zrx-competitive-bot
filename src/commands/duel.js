const {
  SlashCommandBuilder,
  EmbedBuilder
} = require("discord.js");
const { query, ensurePlayer, getPlayer } = require("../database/db");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("duel")
    .setDescription("Manage ZRX competitive duels.")
    .addSubcommand(sub =>
      sub.setName("challenge")
        .setDescription("Challenge another ZRX player.")
        .addUserOption(o => o.setName("user").setDescription("Player to challenge").setRequired(true))
    )
    .addSubcommand(sub =>
      sub.setName("accept")
        .setDescription("Accept a pending duel.")
        .addIntegerOption(o => o.setName("match_id").setDescription("Match ID").setRequired(true))
    )
    .addSubcommand(sub =>
      sub.setName("decline")
        .setDescription("Decline a pending duel.")
        .addIntegerOption(o => o.setName("match_id").setDescription("Match ID").setRequired(true))
    )
    .addSubcommand(sub =>
      sub.setName("active")
        .setDescription("Show active ZRX duels.")
    ),

  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const guildId = interaction.guildId;

    if (sub === "challenge") {
      const opponent = interaction.options.getUser("user");

      if (opponent.bot) return interaction.reply({ content: "❌ You cannot challenge a bot.", ephemeral: true });
      if (opponent.id === interaction.user.id) return interaction.reply({ content: "❌ You cannot challenge yourself.", ephemeral: true });

      await ensurePlayer(guildId, interaction.user.id, interaction.user.username);
      await ensurePlayer(guildId, opponent.id, opponent.username);

      const existing = await query(`
        SELECT id FROM matches
        WHERE guild_id = $1
        AND status IN ('pending', 'active', 'reported')
        AND (
          (challenger_id = $2 AND opponent_id = $3)
          OR (challenger_id = $3 AND opponent_id = $2)
        )
        LIMIT 1
      `, [guildId, interaction.user.id, opponent.id]);

      if (existing.rows.length) {
        return interaction.reply({ content: `❌ You already have an active/pending match (#${existing.rows[0].id}).`, ephemeral: true });
      }

      const result = await query(`
        INSERT INTO matches (guild_id, challenger_id, opponent_id, status)
        VALUES ($1, $2, $3, 'pending')
        RETURNING id
      `, [guildId, interaction.user.id, opponent.id]);

      const id = result.rows[0].id;

      const embed = new EmbedBuilder()
        .setTitle("⚔️ ZRX DUEL CHALLENGE")
        .setDescription(`${interaction.user} has challenged ${opponent} to a sniper duel.`)
        .addFields(
          { name: "Match ID", value: `#${id}`, inline: true },
          { name: "Status", value: "🟡 Pending", inline: true },
          { name: "Next Step", value: `${opponent}, use \`/duel accept match_id:${id}\`` }
        );

      return interaction.reply({ content: `${opponent}`, embeds: [embed] });
    }

    if (sub === "accept" || sub === "decline") {
      const id = interaction.options.getInteger("match_id");
      const match = await query(`SELECT * FROM matches WHERE id = $1 AND guild_id = $2`, [id, guildId]);

      if (!match.rows.length) return interaction.reply({ content: "❌ Match not found.", ephemeral: true });

      const row = match.rows[0];

      if (row.opponent_id !== interaction.user.id) {
        return interaction.reply({ content: "❌ Only the challenged player can do this.", ephemeral: true });
      }

      if (row.status !== "pending") {
        return interaction.reply({ content: `❌ This match is already **${row.status}**.`, ephemeral: true });
      }

      if (sub === "decline") {
        await query(`UPDATE matches SET status = 'declined' WHERE id = $1`, [id]);
        return interaction.reply(`❌ Duel **#${id}** declined.`);
      }

      await query(`UPDATE matches SET status = 'active' WHERE id = $1`, [id]);

      return interaction.reply(
        `⚔️ Duel **#${id}** is now **ACTIVE**!\n` +
        `When finished, use \`/reportmatch match_id:${id}\` to submit the result.`
      );
    }

    if (sub === "active") {
      const result = await query(`
        SELECT * FROM matches
        WHERE guild_id = $1 AND status IN ('pending', 'active', 'reported')
        ORDER BY created_at DESC
        LIMIT 15
      `, [guildId]);

      if (!result.rows.length) return interaction.reply("There are currently no active ZRX duels.");

      const lines = result.rows.map(m =>
        `**#${m.id}** — <@${m.challenger_id}> vs <@${m.opponent_id}> — **${m.status.toUpperCase()}**`
      );

      return interaction.reply({
        embeds: [new EmbedBuilder().setTitle("⚔️ Active ZRX Duels").setDescription(lines.join("\n"))]
      });
    }
  }
};

const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const { formatDuration } = require("../music/manager");

module.exports = {
  data: new SlashCommandBuilder().setName("queue").setDescription("Show the current music queue."),
  async execute(interaction) {
    const manager = interaction.client.music;
    const state = manager.getState(interaction.guildId);
    if (!state.current && !state.queue.length) return interaction.reply("📋 The queue is empty.");
    const lines = [];
    if (state.current) lines.push(`**Now:** 🎵 ${state.current.title} — ${state.current.author}`);
    state.queue.slice(0, 20).forEach((t, i) => lines.push(`**${i + 1}.** ${t.title} — ${t.author} • ${formatDuration(t.duration)}`));
    if (state.queue.length > 20) lines.push(`…and **${state.queue.length - 20}** more.`);
    return interaction.reply({ embeds: [new EmbedBuilder().setTitle("📋 ZRX MUSIC QUEUE").setDescription(lines.join("\n")).setColor(0x5865F2)] });
  }
};

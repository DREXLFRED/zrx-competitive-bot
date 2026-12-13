const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder
} = require("discord.js");

function buildPlayerComponents(guildId, state) {
  const playLabel = state.player?.paused ? "Resume" : "Pause";

  const transport = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`zrx:shuffle:${guildId}`).setLabel("Shuffle").setEmoji("🔀").setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId(`zrx:previous:${guildId}`).setLabel("Previous").setEmoji("⏮️").setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId(`zrx:pause:${guildId}`).setLabel(playLabel).setEmoji(state.player?.paused ? "▶️" : "⏸️").setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId(`zrx:skip:${guildId}`).setLabel("Next").setEmoji("⏭️").setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId(`zrx:queue:${guildId}`).setLabel("Queue").setEmoji("📋").setStyle(ButtonStyle.Primary)
  );

  const options = new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId(`zrx:options:${guildId}`)
      .setPlaceholder("Player options")
      .addOptions([
        { label: "Loop off", value: "loop_off", emoji: "➡️" },
        { label: "Loop current track", value: "loop_track", emoji: "🔂" },
        { label: "Loop queue", value: "loop_queue", emoji: "🔁" },
        { label: "Autoplay", value: "autoplay", emoji: "⚡", description: state.autoplay ? "Enabled" : "Disabled" },
        { label: "24/7 mode", value: "247", emoji: "🌙", description: state.twentyFourSeven ? "Enabled" : "Disabled" },
        { label: "Stop music", value: "stop", emoji: "⏹️" }
      ])
  );

  const utility = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`zrx:playlist:${guildId}`).setLabel("Playlists").setEmoji("🎧").setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId(`zrx:browse:${guildId}`).setLabel("Browse").setEmoji("🔎").setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId(`zrx:settings:${guildId}`).setLabel("Settings").setEmoji("⚙️").setStyle(ButtonStyle.Secondary)
  );

  return [transport, options, utility];
}

module.exports = { buildPlayerComponents };

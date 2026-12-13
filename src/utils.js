function calculateElo(winnerElo, loserElo, k = 32) {
  const expectedWinner = 1 / (1 + Math.pow(10, (loserElo - winnerElo) / 400));
  const expectedLoser = 1 - expectedWinner;

  const newWinner = Math.round(winnerElo + k * (1 - expectedWinner));
  const newLoser = Math.round(loserElo + k * (0 - expectedLoser));

  return {
    winner: newWinner,
    loser: newLoser,
    winnerChange: newWinner - winnerElo,
    loserChange: newLoser - loserElo
  };
}

function formatUser(user) {
  return `<@${user.id}>`;
}

function rankFromElo(elo) {
  if (elo >= 1800) return "🏆 Elite Sniper";
  if (elo >= 1600) return "🥇 Master Sniper";
  if (elo >= 1400) return "🥈 Veteran Sniper";
  if (elo >= 1200) return "🎯 Sniper";
  return "🆕 Recruit";
}

function isAdmin(interaction) {
  return interaction.user.id === process.env.OWNER_ID ||
    interaction.memberPermissions?.has("ManageGuild");
}

module.exports = { calculateElo, formatUser, rankFromElo, isAdmin };

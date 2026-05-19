// src/components/scoreboard.js
/**
 * Render live scoreboard information.
 * If `match` is null/undefined, shows a loading placeholder.
 */
export function renderScoreboard(match) {
  const el = document.getElementById('scoreboard');
  if (!el) return;
  if (!match) {
    el.innerHTML = `<h2>⚡ Loading live IPL…</h2>`;
    return;
  }
  const { battingTeam, bowlingTeam, score, wickets, overs } = match;
  const displayScore = score ?? '0';
  const displayWickets = wickets ?? '0';
  const displayOvers = overs ?? '0.0';
  el.innerHTML = `
    <h2>🏏 ${battingTeam} vs ${bowlingTeam}</h2>
    <div class="details">
      ${battingTeam} ${displayScore}/${displayWickets} (${displayOvers} overs)
    </div>`;
}

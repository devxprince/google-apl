// src/engine/liveMatch.js
/**
 * Simple wrapper to fetch live IPL match data.
 * Uses the public CricAPI (https://cricapi.com) – you must provide a free API key
 * in the .env file as VITE_CRIC_API_KEY.
 *
 * The function returns an object with the most relevant fields for the UI:
 *   score, wickets, overs, battingTeam, bowlingTeam, currentOver (e.g., "14.3")
 */
export async function fetchLiveMatch() {
  const apiKey = import.meta.env.VITE_CRIC_API_KEY;
  if (!apiKey) {
    console.warn('Cric API key not set');
    return null;
  }
  try {
    // First get the list of matches and pick an ongoing IPL T20
    const listResp = await fetch(`https://cricapi.com/api/matches?apikey=${apiKey}`);
    if (!listResp.ok) throw new Error('Failed to fetch matches list');
    const listData = await listResp.json();
    const liveMatch = listData.matches.find(m =>
      m.type === 'T20' &&
      m.matchStarted &&
      (m.team-1?.toLowerCase().includes('ipl') || m.team-2?.toLowerCase().includes('ipl') || m.league?.toLowerCase().includes('ipl'))
    );
    if (!liveMatch) return null;
    // Fetch detailed live score for the selected match
    const detailResp = await fetch(`https://cricapi.com/api/livescore?apikey=${apiKey}&unique_id=${liveMatch.unique_id}`);
    if (!detailResp.ok) throw new Error('Failed to fetch live score');
    const detail = await detailResp.json();
    // Normalise fields (different APIs have slightly different naming)
    return {
      battingTeam: detail.team-1 || detail.team1,
      bowlingTeam: detail.team-2 || detail.team2,
      score: detail.score || detail.runs,
      wickets: detail.wickets || detail.wickets_fallen,
      overs: detail.overs || detail.overs,
      currentOver: detail.current_over || detail.current_over,
    };
  } catch (e) {
    console.error('Live match fetch error:', e);
    return null;
  }
}

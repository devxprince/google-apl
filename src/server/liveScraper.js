// src/server/liveScraper.js
// Fetches live IPL cricket scores from multiple sources
// Also provides a manual score API endpoint for testing

import * as cheerio from 'cheerio';

const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.9,hi;q=0.8',
};

// State tracking
let lastScore = null;
let lastOvers = null;

// Manual override — set via API
let manualScore = null;

export function setManualScore(data) {
  manualScore = data;
}

/**
 * Fetch live IPL score.
 * Priority: manual override → CricAPI → ESPN → Cricbuzz → Google
 */
export async function fetchLiveScore() {
  // If manual score is set, use it
  if (manualScore) {
    const data = { ...manualScore, ballChanged: detectBallChange(manualScore.score, manualScore.overs) };
    return data;
  }

  // Try CricAPI (free, 100 requests/day)
  try {
    const data = await fetchCricAPI();
    if (data) return data;
  } catch (e) {
    console.warn('[Scraper] CricAPI failed:', e.message);
  }

  // Try ESPN
  try {
    const data = await scrapeESPN();
    if (data) return data;
  } catch (e) {
    console.warn('[Scraper] ESPN failed:', e.message);
  }

  // Try Cricbuzz
  try {
    const data = await scrapeCricbuzz();
    if (data) return data;
  } catch (e) {
    console.warn('[Scraper] Cricbuzz failed:', e.message);
  }

  // Try Google
  try {
    const data = await scrapeGoogle();
    if (data) return data;
  } catch (e) {
    console.warn('[Scraper] Google failed:', e.message);
  }

  return null;
}

// ---- CricAPI (free tier) ----
async function fetchCricAPI() {
  // Free API key from cricapi.com (sign up for free)
  const apiKey = process.env.CRIC_API_KEY || '';
  if (!apiKey) return null;

  const url = `https://api.cricapi.com/v1/currentMatches?apikey=${apiKey}&offset=0`;
  const resp = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  const json = await resp.json();
  
  if (!json.data || !Array.isArray(json.data)) return null;
  
  // Find a live IPL match
  const liveMatch = json.data.find(m => 
    m.matchStarted && !m.matchEnded &&
    (m.series_id?.includes('ipl') || m.name?.toLowerCase().includes('ipl') || m.matchType === 'T20')
  );

  if (!liveMatch) return null;

  const teams = liveMatch.teamInfo || [];
  const score = liveMatch.score || [];
  const currentInnings = score.length > 0 ? score[score.length - 1] : null;

  return {
    matchTitle: liveMatch.name || 'IPL Live Match',
    team1: teams[0]?.name || liveMatch.teams?.[0] || 'Team A',
    team2: teams[1]?.name || liveMatch.teams?.[1] || 'Team B',
    score: currentInnings ? `${currentInnings.r}/${currentInnings.w}` : '0/0',
    overs: currentInnings ? `${currentInnings.o}` : '0.0',
    batting: currentInnings?.inning?.replace(' Inning 1', '').replace(' Inning 2', '') || 'Batting',
    status: liveMatch.status || 'LIVE',
    ballChanged: detectBallChange(
      currentInnings ? `${currentInnings.r}/${currentInnings.w}` : '0/0',
      currentInnings ? `${currentInnings.o}` : '0.0'
    ),
  };
}

// ---- ESPN Cricinfo ----
async function scrapeESPN() {
  const url = 'https://hs-consumer-api.espncricinfo.com/v1/pages/matches/current?lang=en&latest=true';
  const resp = await fetch(url, {
    headers: { ...HEADERS, 'Accept': 'application/json' },
    signal: AbortSignal.timeout(8000),
  });
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  const json = await resp.json();

  const matches = json.matches || json.content?.matches || [];
  const liveMatch = matches.find(m =>
    (m.state === 'LIVE' || m.stage === 'RUNNING') &&
    ((m.series?.name || '').toLowerCase().includes('ipl') || m.format === 'T20')
  );
  if (!liveMatch) return null;

  const teams = liveMatch.teams || [];
  const team1 = teams[0]?.team?.name || 'Team A';
  const team2 = teams[1]?.team?.name || 'Team B';
  const scorecard = liveMatch.scorecard || liveMatch.score || [];
  let score = '0/0', overs = '0.0', batting = team1;
  
  if (scorecard.length > 0) {
    const current = scorecard[scorecard.length - 1];
    score = `${current.runs || 0}/${current.wickets || 0}`;
    overs = `${current.overs || 0}`;
    batting = current.team?.name || team1;
  }

  return {
    matchTitle: liveMatch.title || `${team1} vs ${team2}`,
    team1, team2, score, overs, batting,
    status: liveMatch.statusText || 'LIVE',
    ballChanged: detectBallChange(score, overs),
  };
}

// ---- Cricbuzz ----
async function scrapeCricbuzz() {
  const url = 'https://www.cricbuzz.com/cricket-match/live-scores';
  const resp = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(8000) });
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  const html = await resp.text();
  const $ = cheerio.load(html);
  const pageText = $('body').text();
  
  const scorePatterns = pageText.match(/(\w[\w\s]+?)\s+(\d{1,3}\/\d{1,2})\s*\((\d{1,2}\.\d)\s*(?:Ovs?|ov)?\)/gi);
  if (scorePatterns && scorePatterns.length > 0) {
    const first = scorePatterns[0].match(/(\w[\w\s]+?)\s+(\d{1,3}\/\d{1,2})\s*\((\d{1,2}\.\d)\s*(?:Ovs?|ov)?\)/i);
    if (first) {
      return {
        matchTitle: 'IPL Live Match',
        team1: first[1].trim(), team2: '',
        score: first[2], overs: first[3],
        batting: first[1].trim(), status: 'LIVE',
        ballChanged: detectBallChange(first[2], first[3]),
      };
    }
  }
  return null;
}

// ---- Google ----
async function scrapeGoogle() {
  const url = 'https://www.google.com/search?q=IPL+live+score+today';
  const resp = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(8000) });
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  const html = await resp.text();
  const $ = cheerio.load(html);
  const pageText = $('body').text();

  const scoreRegex = /(\w[\w\s]{1,25}?)\s*(\d{1,3}\/\d{1,2})\s*\((\d{1,2}\.\d)\s*(?:Ovs?|ov|Overs?)?\)/gi;
  const matches = [...pageText.matchAll(scoreRegex)];
  if (matches.length >= 1) {
    const m1 = matches[0];
    return {
      matchTitle: 'IPL Live Match',
      team1: m1[1].trim(), team2: matches.length >= 2 ? matches[1][1].trim() : '',
      score: m1[2], overs: m1[3],
      batting: m1[1].trim(), status: 'LIVE',
      ballChanged: detectBallChange(m1[2], m1[3]),
    };
  }
  return null;
}

// ---- Ball change detection ----
function detectBallChange(newScore, newOvers) {
  const changed = (newScore !== lastScore) || (newOvers !== lastOvers);
  lastScore = newScore;
  lastOvers = newOvers;
  return changed;
}

export { lastScore, lastOvers };

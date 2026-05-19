// main.js – CrickPredict full app bootstrap
// Connects to Socket.io server, manages UI state, handles predictions

import { io } from 'socket.io-client';

// ---- Socket connection ----
// In dev: connect to localhost:4000 (separate socket server)
// In prod: connect to same origin (combined server on port 8080)
const SOCKET_URL = window.location.hostname === 'localhost' && window.location.port !== '8080'
  ? 'http://localhost:4000'
  : window.location.origin;
const socket = io(SOCKET_URL);

// ---- DOM refs ----
const $ = (sel) => document.querySelector(sel);
const roomScreen = $('#roomScreen');
const gameScreen = $('#gameScreen');
const userName = $('#userName');
const createRoomBtn = $('#createRoomBtn');
const joinRoomBtn = $('#joinRoomBtn');
const roomCodeInput = $('#roomCodeInput');
const roomCodeDisplay = $('#roomCodeDisplay');
const myPointsEl = $('#myPoints');
const myNameEl = $('#myName');
const viewerCountEl = $('#viewerCount');
const ballNumberEl = $('#ballNumber');
const optionsGrid = $('#optionsGrid');
const triggerBallBtn = $('#triggerBallBtn');
const enterResultBtn = $('#enterResultBtn');
const resultSelector = $('#resultSelector');
const resultOptions = $('#resultOptions');
const countdownText = $('#countdownText');
const ringFill = $('#ringFill');
const toastContainer = $('#toastContainer');
const lbList = $('#lbList');
const totalBallsEl = $('#totalBalls');
const lockedVoteSummary = $('#lockedVoteSummary');

// ---- State ----
let myRoomId = null;
let myName = '';
let myPoints = 0;
let mySocketId = null;
let hasVoted = false;
let countdownTimer = null;
let isAutoMode = false;

// ---- Helpers ----
function genRoomCode() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

function showToast(type, text) {
  const t = document.createElement('div');
  t.className = `toast toast-${type}`;
  t.textContent = text;
  toastContainer.appendChild(t);
  setTimeout(() => t.remove(), 3000);
}

function switchScreen(target) {
  roomScreen.classList.remove('active-screen');
  gameScreen.classList.remove('active-screen');
  target.classList.add('active-screen');
}

function showPredState(stateId) {
  document.querySelectorAll('.pred-state').forEach(s => s.classList.remove('active-state'));
  document.getElementById(stateId).classList.add('active-state');
}

function formatNumber(n) {
  return n.toLocaleString('en-IN');
}

// ---- Prediction options ----
const CRICKET_OPTIONS = [
  { type: 'dot', label: 'Dot Ball', icon: '🟨' },
  { type: 'runs', label: '1-3 Runs', icon: '🟩' },
  { type: 'boundary', label: 'Boundary (4/6)', icon: '🟦' },
  { type: 'wicket', label: 'Wicket', icon: '🟥' },
];

function buildOptions() {
  optionsGrid.innerHTML = '';
  CRICKET_OPTIONS.forEach(opt => {
    const div = document.createElement('div');
    div.className = 'option';
    div.dataset.type = opt.type;
    div.innerHTML = `
      <div class="option-label">${opt.icon} ${opt.label}</div>
      <div class="option-pct" data-pct="${opt.type}">0%</div>
      <div class="option-bar"><div class="option-bar-fill" data-fill="${opt.type}"></div></div>
      <div class="option-voters" data-voters="${opt.type}">0 votes</div>
    `;
    div.addEventListener('click', () => {
      if (hasVoted) return;
      hasVoted = true;
      document.querySelectorAll('.option').forEach(o => o.classList.add('disabled'));
      div.classList.remove('disabled');
      div.classList.add('selected');
      socket.emit('vote', { choice: opt.type });
      showToast('success', `You predicted: ${opt.label}!`);
    });
    optionsGrid.appendChild(div);
  });
}

function updateVoteBars(summary) {
  if (!summary) return;
  CRICKET_OPTIONS.forEach(opt => {
    const pct = summary.pct[opt.type] || 0;
    const count = summary.counts[opt.type] || 0;
    const fillEl = document.querySelector(`[data-fill="${opt.type}"]`);
    const pctEl = document.querySelector(`[data-pct="${opt.type}"]`);
    const votersEl = document.querySelector(`[data-voters="${opt.type}"]`);
    if (fillEl) fillEl.style.width = pct + '%';
    if (pctEl) pctEl.textContent = pct + '%';
    if (votersEl) votersEl.textContent = count + (count === 1 ? ' vote' : ' votes');
  });
}

function startCountdown(seconds) {
  let remaining = seconds;
  const circumference = 2 * Math.PI * 18; // r=18
  countdownText.textContent = remaining;
  ringFill.style.strokeDashoffset = '0';

  countdownTimer = setInterval(() => {
    remaining--;
    countdownText.textContent = remaining;
    const offset = circumference * (1 - remaining / seconds);
    ringFill.style.strokeDashoffset = offset;
    if (remaining <= 2) {
      ringFill.style.stroke = '#ff5252';
    }
    if (remaining <= 0) {
      clearInterval(countdownTimer);
    }
  }, 1000);
}

function buildResultSelector() {
  resultOptions.innerHTML = '';
  CRICKET_OPTIONS.forEach(opt => {
    const div = document.createElement('div');
    div.className = 'result-option';
    div.textContent = `${opt.icon} ${opt.label}`;
    div.addEventListener('click', () => {
      socket.emit('ball-result', { result: opt.type });
    });
    resultOptions.appendChild(div);
  });
}

function renderLeaderboard(list) {
  lbList.innerHTML = '';
  list.forEach((user, idx) => {
    const row = document.createElement('div');
    row.className = 'lb-row' + (user.socketId === mySocketId ? ' is-me' : '');
    const rankClass = idx === 0 ? 'gold' : idx === 1 ? 'silver' : idx === 2 ? 'bronze' : '';
    row.innerHTML = `
      <div class="lb-rank ${rankClass}">#${idx + 1}</div>
      <div class="lb-name">${user.name}${user.socketId === mySocketId ? ' (You)' : ''}</div>
      ${user.streak >= 2 ? `<div class="lb-streak">🔥 ${user.streak}</div>` : ''}
      <div class="lb-pts">${formatNumber(user.points)} pts</div>
    `;
    lbList.appendChild(row);
  });
}

// ---- Room actions ----
createRoomBtn.addEventListener('click', () => {
  myName = userName.value.trim();
  if (!myName) { showToast('error', 'Enter your name!'); return; }
  const code = genRoomCode();
  socket.emit('create-room', { roomId: code, userName: myName }, (res) => {
    if (res.ok) {
      myRoomId = code;
      roomCodeDisplay.textContent = `ROOM: ${code}`;
      myNameEl.textContent = myName;
      switchScreen(gameScreen);
      showToast('success', `Room ${code} created! Share this code with friends.`);
    }
  });
});

joinRoomBtn.addEventListener('click', () => {
  myName = userName.value.trim();
  if (!myName) { showToast('error', 'Enter your name!'); return; }
  const code = roomCodeInput.value.trim().toUpperCase();
  if (!code) { showToast('error', 'Enter room code!'); return; }
  socket.emit('join-room', { roomId: code, userName: myName }, (res) => {
    if (res.ok) {
      myRoomId = code;
      roomCodeDisplay.textContent = `ROOM: ${code}`;
      myNameEl.textContent = myName;
      switchScreen(gameScreen);
      showToast('success', `Joined room ${code}!`);
    } else {
      showToast('error', res.error || 'Could not join room');
    }
  });
});

// ---- Trigger new ball ----
triggerBallBtn.addEventListener('click', () => {
  socket.emit('new-ball');
});

// ---- Auto-mode toggle ----
document.addEventListener('toggle-auto', () => {
  isAutoMode = !isAutoMode;
  socket.emit('toggle-auto', { enabled: isAutoMode });
  const autoBtn = document.getElementById('autoModeBtn');
  if (autoBtn) {
    autoBtn.textContent = isAutoMode ? '🤖 Auto: ON' : '🤖 Auto: OFF';
    autoBtn.classList.toggle('auto-on', isAutoMode);
  }
  showToast(isAutoMode ? 'success' : 'info', isAutoMode ? 'Auto-prediction ON! Predictions will trigger on every new ball from live score.' : 'Auto-prediction OFF. Use manual trigger.');
});

// ---- Manual Score Update (from Google) ----
const manualScoreToggle = document.getElementById('manualScoreToggle');
const manualScoreForm = document.getElementById('manualScoreForm');
const msSubmit = document.getElementById('msSubmit');

if (manualScoreToggle) {
  manualScoreToggle.addEventListener('click', () => {
    manualScoreForm.style.display = manualScoreForm.style.display === 'none' ? 'flex' : 'none';
  });
}

if (msSubmit) {
  msSubmit.addEventListener('click', () => {
    const team1 = document.getElementById('msTeam1').value.trim() || 'Team A';
    const team2 = document.getElementById('msTeam2').value.trim() || 'Team B';
    const score = document.getElementById('msScore').value.trim() || '0/0';
    const overs = document.getElementById('msOvers').value.trim() || '0.0';
    socket.emit('update-score', {
      matchTitle: `${team1} vs ${team2}`,
      team1, team2, score, overs,
      batting: team1, status: 'LIVE',
    });
    showToast('success', `Score updated: ${team1} ${score} (${overs} ov)`);
  });
}

// ---- Enter result ----
enterResultBtn.addEventListener('click', () => {
  resultSelector.style.display = resultSelector.style.display === 'none' ? 'block' : 'none';
});

// ---- Socket events ----
socket.on('connect', () => {
  mySocketId = socket.id;
});

socket.on('user-count', (count) => {
  viewerCountEl.textContent = `${formatNumber(count)} Fans`;
});

socket.on('ball-open', ({ ballNumber }) => {
  hasVoted = false;
  ballNumberEl.textContent = ballNumber;
  buildOptions();
  buildResultSelector();
  showPredState('predOpen');
  startCountdown(8);
  ringFill.style.stroke = 'var(--accent)';
});

socket.on('vote-update', ({ summary, voterName, choice }) => {
  updateVoteBars(summary);
  if (voterName !== myName) {
    // small notification
  }
});

socket.on('ball-locked', ({ summary }) => {
  if (countdownTimer) clearInterval(countdownTimer);
  updateVoteBars(summary);
  showPredState('predLocked');
  // Build locked summary
  lockedVoteSummary.innerHTML = '';
  CRICKET_OPTIONS.forEach(opt => {
    const pct = summary.pct[opt.type] || 0;
    const count = summary.counts[opt.type] || 0;
    const row = document.createElement('div');
    row.className = 'vote-summary-row';
    row.innerHTML = `<span>${opt.icon} ${opt.label}</span><span>${pct}% (${count})</span>`;
    lockedVoteSummary.appendChild(row);
  });
});

socket.on('ball-result', ({ result, pointsMap, leaderboard, ballCount }) => {
  if (countdownTimer) clearInterval(countdownTimer);
  const resultOpt = CRICKET_OPTIONS.find(o => o.type === result);
  const myResult = pointsMap[mySocketId];

  const resultIcon = $('#resultIcon');
  const resultTitle = $('#resultTitle');
  const resultMessage = $('#resultMessage');
  const resultPointsAward = $('#resultPointsAward');

  if (myResult && myResult.correct) {
    resultIcon.textContent = '🎉';
    resultTitle.textContent = `${resultOpt.icon} ${resultOpt.label}!`;
    resultMessage.textContent = 'You predicted correctly!';
    resultPointsAward.textContent = `+200 Points!`;
    showToast('success', `🎉 Correct! +200 Points!`);
    myPoints += 200;
  } else if (myResult) {
    resultIcon.textContent = '❌';
    resultTitle.textContent = `${resultOpt.icon} ${resultOpt.label}`;
    resultMessage.textContent = 'Better luck next ball!';
    resultPointsAward.textContent = '+0 Points';
  } else {
    resultIcon.textContent = '⚡';
    resultTitle.textContent = `${resultOpt.icon} ${resultOpt.label}`;
    resultMessage.textContent = 'You didn\'t vote this ball.';
    resultPointsAward.textContent = '';
  }

  myPointsEl.textContent = `${formatNumber(myPoints)} pts`;
  totalBallsEl.textContent = `${ballCount} balls played`;
  renderLeaderboard(leaderboard);
  showPredState('predResult');

  // Auto go back to waiting after 4s
  setTimeout(() => {
    showPredState('predWaiting');
  }, 4000);
});

socket.on('leaderboard', (list) => {
  renderLeaderboard(list);
});

socket.on('toast', ({ type, text }) => {
  showToast(type, text);
});

socket.on('disconnect', () => {
  showToast('error', 'Disconnected from server!');
});

// ---- Live Score from server (scraped from Google/Cricbuzz) ----
socket.on('live-score', (data) => {
  if (!data) return;
  const matchTitle = $('#matchTitle');
  const scoreDetails = $('#scoreDetails');
  const ballNum = $('#ballNumber');
  if (matchTitle) {
    matchTitle.textContent = `🏏 ${data.team1 || 'Team A'}${data.team2 ? ' vs ' + data.team2 : ''}`;
  }
  if (scoreDetails) {
    scoreDetails.textContent = `${data.batting || data.team1 || ''} ${data.score || '0/0'} (${data.overs || '0.0'} ov) — ${data.status || 'LIVE'}`;
  }
  // Update live indicator
  const liveScoreBar = document.getElementById('liveScoreBar');
  if (liveScoreBar) {
    liveScoreBar.textContent = `📡 LIVE: ${data.batting || data.team1 || ''} ${data.score || ''} (${data.overs || ''} ov)`;
    liveScoreBar.classList.add('pulse-once');
    setTimeout(() => liveScoreBar.classList.remove('pulse-once'), 600);
  }
});

socket.on('auto-mode', ({ enabled }) => {
  isAutoMode = enabled;
  const autoBtn = document.getElementById('autoModeBtn');
  if (autoBtn) {
    autoBtn.textContent = enabled ? '🤖 Auto: ON' : '🤖 Auto: OFF';
    autoBtn.classList.toggle('auto-on', enabled);
  }
});

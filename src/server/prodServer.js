// src/server/prodServer.js
// Production server — serves Vite build + Socket.io on a single port
import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { fileURLToPath } from 'url';
import path from 'path';
import { fetchLiveScore, setManualScore } from './liveScraper.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, { cors: { origin: '*' } });

// Serve the Vite build output (static files)
const distPath = path.join(__dirname, '..', '..', 'dist');
app.use(express.static(distPath));

// SPA fallback — serve index.html for any non-file route
app.get('{*path}', (req, res) => {
  res.sendFile(path.join(distPath, 'index.html'));
});

// ============ LIVE SCORE POLLING ============
let latestLiveScore = null;
let autoMode = false;

async function pollLiveScore() {
  try {
    const data = await fetchLiveScore();
    if (data) {
      latestLiveScore = data;
      io.emit('live-score', data);
      console.log(`[LIVE] ${data.batting || data.team1} ${data.score} (${data.overs} ov)`);

      if (data.ballChanged && autoMode) {
        for (const [roomId, room] of rooms) {
          if (!room.currentBall || room.currentBall.state === 'result' || room.currentBall.state === null) {
            room.ballCount++;
            room.currentBall = { state: 'open', votes: new Map(), startTime: Date.now() };
            io.to(roomId).emit('ball-open', { ballNumber: room.ballCount, autoTriggered: true });
            const captured = room.ballCount;
            setTimeout(() => {
              if (room.currentBall && room.currentBall.state === 'open') {
                room.currentBall.state = 'locked';
                const summary = buildVoteSummary(room);
                io.to(roomId).emit('ball-locked', { summary });
              }
            }, 8000);
          }
        }
      }
    }
  } catch (e) {
    console.warn('[LIVE] Poll error:', e.message);
  }
}

setInterval(pollLiveScore, 10000);
setTimeout(pollLiveScore, 2000);

// ============ ROOM HELPERS ============
const rooms = new Map();

function getOrCreateRoom(roomId) {
  if (!rooms.has(roomId)) {
    rooms.set(roomId, { users: new Map(), currentBall: null, ballCount: 0 });
  }
  return rooms.get(roomId);
}

function getLeaderboard(room) {
  const list = [];
  for (const [sid, u] of room.users) {
    list.push({ name: u.name, points: u.points, streak: u.streak, socketId: sid });
  }
  list.sort((a, b) => b.points - a.points);
  return list;
}

function buildVoteSummary(room) {
  const counts = { dot: 0, runs: 0, boundary: 0, wicket: 0 };
  let total = 0;
  for (const choice of room.currentBall.votes.values()) {
    if (counts.hasOwnProperty(choice)) counts[choice]++;
    total++;
  }
  const pct = {};
  for (const key in counts) {
    pct[key] = total > 0 ? Math.round((counts[key] / total) * 100) : 0;
  }
  return { counts, pct, total };
}

// ============ SOCKET HANDLERS ============
io.on('connection', (socket) => {
  console.log('Connected:', socket.id);
  let currentRoom = null;
  let currentName = null;

  if (latestLiveScore) socket.emit('live-score', latestLiveScore);

  socket.on('create-room', ({ roomId, userName }, cb) => {
    currentRoom = roomId;
    currentName = userName;
    const room = getOrCreateRoom(roomId);
    room.users.set(socket.id, { name: userName, points: 0, streak: 0 });
    socket.join(roomId);
    cb({ ok: true, roomId });
    io.to(roomId).emit('leaderboard', getLeaderboard(room));
    io.to(roomId).emit('user-count', room.users.size);
  });

  socket.on('join-room', ({ roomId, userName }, cb) => {
    const room = rooms.get(roomId);
    if (!room) { cb({ ok: false, error: 'Room not found' }); return; }
    currentRoom = roomId;
    currentName = userName;
    room.users.set(socket.id, { name: userName, points: 0, streak: 0 });
    socket.join(roomId);
    cb({ ok: true, roomId });
    io.to(roomId).emit('leaderboard', getLeaderboard(room));
    io.to(roomId).emit('user-count', room.users.size);
    io.to(roomId).emit('toast', { type: 'info', text: `${userName} joined!` });
    if (room.currentBall && room.currentBall.state === 'open') {
      socket.emit('ball-open', { ballNumber: room.ballCount });
    }
  });

  socket.on('toggle-auto', ({ enabled }) => {
    autoMode = enabled;
    io.emit('auto-mode', { enabled: autoMode });
  });

  socket.on('update-score', (data) => {
    setManualScore(data);
    latestLiveScore = { ...data, ballChanged: true };
    io.emit('live-score', latestLiveScore);
  });

  socket.on('new-ball', () => {
    if (!currentRoom) return;
    const room = rooms.get(currentRoom);
    if (!room) return;
    room.ballCount++;
    room.currentBall = { state: 'open', votes: new Map(), startTime: Date.now() };
    io.to(currentRoom).emit('ball-open', { ballNumber: room.ballCount });
    const captured = room.ballCount;
    setTimeout(() => {
      if (room.currentBall && room.currentBall.state === 'open') {
        room.currentBall.state = 'locked';
        const summary = buildVoteSummary(room);
        io.to(currentRoom).emit('ball-locked', { summary });
      }
    }, 8000);
  });

  socket.on('vote', ({ choice }) => {
    if (!currentRoom) return;
    const room = rooms.get(currentRoom);
    if (!room || !room.currentBall || room.currentBall.state !== 'open') return;
    if (room.currentBall.votes.has(socket.id)) return;
    room.currentBall.votes.set(socket.id, choice);
    const summary = buildVoteSummary(room);
    io.to(currentRoom).emit('vote-update', { summary, voterName: currentName, choice });
  });

  socket.on('ball-result', ({ result }) => {
    if (!currentRoom) return;
    const room = rooms.get(currentRoom);
    if (!room || !room.currentBall) return;
    room.currentBall.state = 'result';
    const pointsMap = {};
    for (const [sid, choice] of room.currentBall.votes) {
      const user = room.users.get(sid);
      if (!user) continue;
      if (choice === result) {
        user.points += 200;
        user.streak++;
        pointsMap[sid] = { earned: 200, correct: true, streak: user.streak };
      } else {
        user.streak = 0;
        pointsMap[sid] = { earned: 0, correct: false, streak: 0 };
      }
    }
    io.to(currentRoom).emit('ball-result', {
      result, pointsMap,
      leaderboard: getLeaderboard(room),
      ballCount: room.ballCount,
    });
    room.currentBall = null;
  });

  socket.on('disconnect', () => {
    if (currentRoom) {
      const room = rooms.get(currentRoom);
      if (room) {
        room.users.delete(socket.id);
        io.to(currentRoom).emit('leaderboard', getLeaderboard(room));
        io.to(currentRoom).emit('user-count', room.users.size);
        io.to(currentRoom).emit('toast', { type: 'info', text: `${currentName} left` });
        if (room.users.size === 0) rooms.delete(currentRoom);
      }
    }
  });
});

// ============ START ============
const PORT = process.env.PORT || 8080;
httpServer.listen(PORT, () => {
  console.log(`🏏 CrickPredict running on http://localhost:${PORT}`);
  console.log(`📡 Live score polling active`);
});

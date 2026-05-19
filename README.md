# 🏏 CrickPredict – Live IPL Prediction with Friends

Predict every ball of live IPL matches with your friends! Earn points, climb the leaderboard, and prove you're the ultimate cricket fan.

## Features

- 🎮 **Room-based Multiplayer** — Create/join rooms with friends using a 6-character code
- ⚡ **Ball-by-Ball Predictions** — Predict Dot Ball, 1-3 Runs, Boundary (4/6), or Wicket
- 📡 **Live Score Integration** — Auto-fetches live IPL scores from multiple sources (CricAPI, ESPN, Cricbuzz)
- 🏆 **Real-time Leaderboard** — Track points, streaks, and rankings
- 🤖 **Auto-Prediction Mode** — Automatically triggers predictions on every new ball
- 📺 **JioHotstar Integration** — Watch the match live within the app

## Tech Stack

- **Frontend**: Vanilla JS + Vite + Socket.io Client
- **Backend**: Node.js + Express + Socket.io
- **Live Scores**: Cheerio-based scraping + CricAPI
- **Deployment**: Docker + Google Cloud Run

## Getting Started

### Prerequisites
- Node.js 20+

### Install & Run (Development)

```bash
# Install dependencies
npm install

# Start the socket server (port 4000)
npm run server

# Start the Vite dev server (port 5173) — in another terminal
npm run dev
```

### Production Build

```bash
# Build frontend
npm run build

# Start production server (serves frontend + socket on port 8080)
npm start
```

### Docker

```bash
docker build -t crickpredict .
docker run -p 8080:8080 crickpredict
```

## Environment Variables

| Variable | Description |
|----------|-------------|
| `CRIC_API_KEY` | Optional — Free API key from [cricapi.com](https://cricapi.com) |
| `PORT` | Server port (default: 8080) |

## Live Deployment

🌐 **Cloud Run**: https://crickpredict-123007869927.us-central1.run.app

## License

MIT

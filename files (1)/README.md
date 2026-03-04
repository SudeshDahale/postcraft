# PostCraft AI v2 — Setup Guide

## What's New

- **🔑 Set keys once, forever** — API keys saved to SQLite DB. No re-entering on refresh.
- **🔄 Auto token renewal** — Instagram Graph API token auto-renews on day 50 of 60 (server cron).
- **🎬 Video generation** — Generate Reels via fal.ai's Kling model.
- **🔒 Keys stay server-side** — Groq and fal.ai keys never sent to the browser.
- **📦 Scalable structure** — Routes, services, DB all separated.

---

## Folder Structure

```
postcraft/
├── client/
│   └── index.html          ← Frontend (single file)
└── server/
    ├── index.js            ← Entry point + cron jobs
    ├── .env                ← Only PORT goes here
    ├── postcraft.db        ← SQLite DB (auto-created on first run)
    ├── db/
    │   └── database.js     ← DB schema + helpers
    ├── routes/
    │   ├── ai.js           ← POST /ai/generate (Groq proxy)
    │   ├── config.js       ← GET/POST /config (API key storage)
    │   ├── media.js        ← POST /media/image (fal.ai proxy)
    │   ├── publish.js      ← POST /publish
    │   ├── schedule.js     ← GET/POST/DELETE /schedule
    │   ├── token.js        ← GET/POST /token/status|exchange|refresh
    │   └── video.js        ← POST /video/generate
    ├── services/
    │   ├── instagram.js    ← Image + Video (Reels) publishing
    │   ├── linkedin.js     ← LinkedIn publishing
    │   ├── twitter.js      ← Twitter publishing
    │   ├── tokenManager.js ← Token exchange + auto-renewal
    │   └── videoGenerator.js ← fal.ai video generation
    └── middleware/
        └── errorHandler.js
```

---

## Installation

```bash
cd server
npm install
```

## Running

```bash
npm run dev    # development (nodemon)
npm start      # production
```

Open `client/index.html` in your browser (or serve it via any static host).

---

## First-Time Setup

1. Start the server: `npm run dev`
2. Open `client/index.html`
3. Click **⚙️ Settings** in the sidebar
4. Enter your API keys — they'll be **saved to the server database permanently**:
   - **Groq API Key** — get at [console.groq.com](https://console.groq.com)
   - **fal.ai API Key** — get at [fal.ai/dashboard](https://fal.ai/dashboard)
   - **Instagram Account ID** — your Business/Creator account numeric ID
   - **Meta App ID + Secret** — from [developers.facebook.com](https://developers.facebook.com)
5. Click **💾 Save All to Server**
6. Click **🔑 Token** to exchange your short-lived Instagram token for a 60-day token

That's it — you never need to re-enter keys again.

---

## Instagram Token Auto-Renewal

The server runs a cron every day at 9 AM that checks your token expiry.
**If ≤10 days remain (i.e. day 50+ of a 60-day token), it auto-renews.**

Requirements for auto-renewal:
- `META_APP_ID` and `META_APP_SECRET` must be saved (done when you first exchange a token)
- Server must be running

You can also manually trigger a refresh: `POST /token/refresh`

---

## API Endpoints

| Method | Route | Description |
|--------|-------|-------------|
| GET | `/config` | View saved key statuses (values masked) |
| POST | `/config` | Save API keys to DB |
| GET | `/token/status` | Check Instagram token expiry |
| POST | `/token/exchange` | Exchange short → 60-day token |
| POST | `/token/refresh` | Manually refresh token |
| POST | `/ai/generate` | Generate caption via Groq |
| POST | `/media/image` | Generate image via fal.ai |
| POST | `/video/generate` | Generate video via fal.ai Kling |
| POST | `/publish` | Publish immediately to platforms |
| GET | `/schedule` | List scheduled posts |
| POST | `/schedule` | Create a scheduled post |
| DELETE | `/schedule/:id` | Cancel a scheduled post |
| GET | `/health` | Server health check |

---

## Video Generation

Select **🎬 Video (Reel)** in the sidebar before describing your post.
The server uses `fal-ai/kling-video` to generate a 5-second, square-format video optimized for Instagram Reels.

Video generation takes **30–90 seconds** — the UI shows a spinner while it processes.

---

## Security Notes

- All API keys live in `postcraft.db` on your server — never in the browser
- The `/config` GET endpoint masks key values (shows only first 6 chars)
- In production, add authentication middleware to protect your API endpoints

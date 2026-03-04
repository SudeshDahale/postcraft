# PostCraft AI SaaS v3

A multi-user SaaS social media agent with:
- JWT auth (register/login per user)
- Per-user API key storage (set once, persists in DB)
- LLM provider selector: **Groq, OpenAI, Anthropic, Mistral, OpenRouter**
- Image & video generation via fal.ai
- Auto-renew Instagram tokens on day 50 of 60
- Schedule posts (survive server restarts)
- **Separate admin dashboard** for user management

---

## Folder Structure

```
postcraft/
│
├── server/                         ← Node.js Express API
│   ├── index.js                    ← Entry point, cron jobs
│   ├── .env                        ← PORT + JWT_SECRET only
│   ├── package.json
│   ├── postcraft.db                ← SQLite DB (auto-created)
│   │
│   ├── db/
│   │   └── database.js             ← All DB helpers (users, config, posts, logs)
│   │
│   ├── middleware/
│   │   ├── auth.js                 ← JWT verify, requireAuth, requireAdmin
│   │   └── errorHandler.js
│   │
│   ├── routes/
│   │   ├── auth.js                 ← POST /auth/register|login, GET /auth/me
│   │   ├── config.js               ← GET/POST /config (per-user key storage)
│   │   ├── ai.js                   ← POST /ai/generate, GET /ai/providers
│   │   ├── media.js                ← POST /media/image
│   │   ├── video.js                ← POST /video/generate
│   │   ├── publish.js              ← POST /publish
│   │   ├── schedule.js             ← GET/POST/DELETE /schedule
│   │   ├── token.js                ← GET/POST /token/status|exchange|refresh
│   │   └── admin.js                ← GET/POST/PATCH/DELETE /admin/users, /admin/stats
│   │
│   └── services/
│       ├── llmService.js           ← Multi-provider LLM (Groq/OpenAI/Anthropic/Mistral/OpenRouter)
│       ├── instagram.js            ← Image + Reel publishing (user-scoped)
│       ├── linkedin.js
│       ├── twitter.js
│       ├── tokenManager.js         ← Exchange + auto-renew Instagram tokens (per user)
│       └── videoGenerator.js       ← fal.ai image + video generation
│
├── client/
│   └── index.html                  ← SaaS app (login → full agent UI)
│
└── admin/
    └── index.html                  ← Admin dashboard (user management)
```

---

## Setup & Run

### 1. Install dependencies

```bash
cd server
npm install
```

### 2. Configure environment

Edit `server/.env`:

```env
PORT=5000
JWT_SECRET=replace-with-a-long-random-string-in-production
```

> Only these two values are needed. All API keys are stored in the SQLite DB via the UI.

### 3. Start the server

```bash
# Development (auto-restart on changes)
cd server
npm run dev

# Production
cd server
npm start
```

You'll see:
```
🚀 PostCraft AI SaaS Server — http://localhost:5000
👤 First user to register becomes admin automatically
```

### 4. Open the SaaS app

Open `client/index.html` in your browser (double-click or use Live Server).

**First run:** Register an account — the very first registration is automatically made **admin**.

### 5. Open the Admin Dashboard

Open `admin/index.html` in your browser — this is completely separate from the client app.

Log in with your admin account credentials.

---

## First-Time Configuration (per user)

1. Log in to the SaaS app (`client/index.html`)
2. Click **⚙️ Settings** in the sidebar
3. Choose your **LLM Provider** (Groq, OpenAI, Anthropic, Mistral, or OpenRouter)
4. Paste your API key for that provider
5. Add your **fal.ai key** for image/video generation
6. Add your **Instagram Account ID** + Meta App credentials
7. Click **💾 Save All to Server** — keys are saved in the DB permanently

**To set up the Instagram token:**
1. Click **🔑 Token** in the sidebar
2. Paste your short-lived token + Meta App ID + Secret
3. Click **Exchange** — server saves the 60-day token
4. Auto-renewal happens on day 50 automatically

---

## LLM Provider Setup

| Provider | Key Name | Where to get it |
|----------|----------|----------------|
| Groq | `GROQ_API_KEY` | [console.groq.com](https://console.groq.com) — free tier |
| OpenAI | `OPENAI_API_KEY` | [platform.openai.com/api-keys](https://platform.openai.com/api-keys) |
| Anthropic | `ANTHROPIC_API_KEY` | [console.anthropic.com](https://console.anthropic.com) |
| Mistral | `MISTRAL_API_KEY` | [console.mistral.ai](https://console.mistral.ai) |
| OpenRouter | `OPENROUTER_API_KEY` | [openrouter.ai/keys](https://openrouter.ai/keys) — access all models from one key |

**Changing providers:** Go to ⚙️ Settings → select a different provider → paste its key → Save. The backend immediately uses the new provider for all subsequent generations. No server restart needed.

---

## Admin Dashboard Guide

Open `admin/index.html` and log in with an admin account.

### Dashboard
- Total users, active users, posts published, AI generations
- Recent activity feed

### Users
- **Search** by name or email
- **Filter** by status (active/suspended/pending) or plan
- **Add User** — create account with any role/plan
- **Edit** — change name, status, plan, role
- **Suspend** — immediately blocks access (403 on next request)
- **Activate** — restores access
- **Delete** — permanently removes user and all their data

### Activity Log
- Full audit trail of all user actions (publish, generate_image, generate_video, ai_generate)

---

## API Reference

### Auth
| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| POST | `/auth/register` | — | Create account |
| POST | `/auth/login` | — | Get JWT token |
| GET | `/auth/me` | ✓ | Current user info |

### User Config
| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| GET | `/config` | ✓ | Get saved keys (masked) |
| POST | `/config` | ✓ | Save keys to DB |

### AI & Media
| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| GET | `/ai/providers` | — | List LLM providers + models |
| POST | `/ai/generate` | ✓ | Generate text via user's LLM |
| POST | `/media/image` | ✓ | Generate image via fal.ai |
| POST | `/video/generate` | ✓ | Generate video via fal.ai |

### Publishing
| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| POST | `/publish` | ✓ | Publish immediately |
| GET | `/schedule` | ✓ | List scheduled posts |
| POST | `/schedule` | ✓ | Schedule a post |
| DELETE | `/schedule/:id` | ✓ | Cancel scheduled post |

### Token
| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| GET | `/token/status` | ✓ | Check token expiry |
| POST | `/token/exchange` | ✓ | Exchange short → 60-day token |
| POST | `/token/refresh` | ✓ | Manually refresh |

### Admin
| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| GET | `/admin/stats` | admin | Dashboard stats |
| GET | `/admin/users` | admin | List all users |
| POST | `/admin/users` | admin | Create user |
| PATCH | `/admin/users/:id` | admin | Update user |
| DELETE | `/admin/users/:id` | admin | Delete user |
| POST | `/admin/users/:id/suspend` | admin | Suspend user |
| POST | `/admin/users/:id/activate` | admin | Activate user |

---

## Production Notes

- Change `JWT_SECRET` in `.env` to a long random string
- Add HTTPS (nginx reverse proxy recommended)
- Back up `postcraft.db` regularly
- Consider rate limiting with `express-rate-limit` for production

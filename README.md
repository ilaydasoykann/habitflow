# HabitFlow — Smart Habit Tracker

SE 3355 Web Programming final project. React + Tailwind frontend, Node/Express REST backend, any SQL DB.

| Part | Folder | Owner | Status |
|---|---|---|---|
| Frontend (complete) | `frontend/` | Person 1 | ✅ done — runs on a built-in mock API |
| Backend + database | `backend/` | Person 2 | ✅ done (see `backend/README.md`) |
| Analytics, integration, deploy | – | Person 3 | analytics and integration ✅, deploy ⏳ |

## Run the frontend (no backend needed)

```bash
cd frontend
npm install
npm run dev          # http://localhost:5173  → click "Try the live demo"
npm test             # 28 tests
npm run build        # production build → dist/
```

The default `.env` is `VITE_USE_MOCK=true`: data lives in the browser's localStorage, so the whole app works offline.
Demo account: click **"Try the live demo"** (90 days of data) or register a fresh user.

## Docs (read these first if you are Person 2 / 3)
- [`docs/API_CONTRACT.md`](docs/API_CONTRACT.md) — every endpoint, validation rule, error shape, suggested DB tables
- [`docs/ALGORITHMS.md`](docs/ALGORITHMS.md) — streak / XP / level / achievement / insight rules to re-implement
- [`docs/samples/`](docs/samples) — real example JSON responses
- [`backend/README.md`](backend/README.md) — run the API, folder map
- [`docs/BACKEND_REPORT.md`](docs/BACKEND_REPORT.md) — report notes for the backend
- [`docs/FRONTEND_REPORT.md`](docs/FRONTEND_REPORT.md) — draft report section for the frontend

## Connect the frontend to the real backend
In `frontend/.env`: `VITE_USE_MOCK=false` and `VITE_API_URL=http://localhost:4000`, then restart `npm run dev`.
**All-or-nothing** — it can't be switched module by module (the mock's analytics read the mock's own storage). The backend must also allow CORS for the frontend and the `X-Client-Date` header.

## Frontend structure
```
frontend/src
├─ pages/        one file per screen
├─ components/   ui kit, layout (sidebar, bell), HabitForm, MoodCheckin, Heatmap, CommandPalette…
├─ context/      Auth, Data, I18n, Theme, Toast
├─ services/     api.js (ONLY place that talks to a backend) · httpTransport · mockTransport · engine (pure rules) · seed
├─ lib/          dates, quickParse (NL parser), confetti, download…
├─ i18n/         en.js / tr.js (identical keys — enforced by a test)
└─ data/         icons, colors, categories, achievement meta
```

## Deploy
- **Frontend → Vercel**: root directory `frontend`, framework Vite, build `npm run build`, output `dist`. `vercel.json` already contains the SPA rewrite. The published site always uses the real API at `VITE_API_URL` from `frontend/.env.production` (a value set in the Vercel dashboard wins over the file).
- **Backend → Render** (Person 2/3): set `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGIN` as env vars (never commit secrets).

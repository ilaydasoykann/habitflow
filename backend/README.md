# HabitFlow backend (Node.js + Express + PostgreSQL)

REST API that implements `docs/API_CONTRACT.md`. The rules (streak, XP, level, badges) are in `src/lib/engine.js`,
the same pure functions the frontend mock uses, so both sides always agree.

## Run it locally

1. **A database.** Easiest: a free [Neon](https://neon.tech) project → copy its connection string.
   (Or a local PostgreSQL: `createdb habitflow`.)
2. `cd backend && npm install`
3. `cp .env.example .env` and fill in `DATABASE_URL` and `JWT_SECRET`
   (for Neon also `DB_SSL=true`; generate a secret with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`).
4. `npm run db:init` creates the tables from `sql/schema.sql` (`npm run db:init -- --reset` wipes and recreates, development only).
5. `npm run dev` → http://localhost:4000/health should answer `{"ok":true}`.
6. Tests: `npm test` (needs a **separate empty** database: set `TEST_DATABASE_URL`; the tests wipe it).

## Use it with the frontend
In `frontend/.env`: `VITE_USE_MOCK=false` and `VITE_API_URL=http://localhost:4000`, then `npm run dev` in `frontend/`.
Add the frontend address to `CORS_ORIGIN` in `backend/.env`.

## Folder map
```
backend/
├─ sql/schema.sql        all tables (+ reset.sql for development)
└─ src/
   ├─ server.js, app.js  start-up, middleware order, route mounting
   ├─ config.js, db.js   env variables, connection pool + transaction helper
   ├─ middleware/        auth (JWT), errors (one error shape), clientDate (X-Client-Date)
   ├─ routes/            auth, habits (+completions), goals, moods, misc (read-only endpoints)
   ├─ lib/               engine.js (rules), state.js (DB → state), seed.js (demo data), validate.js, dates.js
   └─ stubs/             old fixed example answers, no longer used
```

## How a write works (read this once, it explains every route)
`POST /api/habits/:id/logs` → open a transaction → lock the user row → `loadState()` reads the user's data →
`applyCompletion()` (pure rules) decides XP, streak and badges → we INSERT the log, the XP transaction and new badges → commit.
Undo deletes the log **and** its XP row. Locking + primary keys mean double taps can never pay twice.

## Status
Every endpoint in `docs/API_CONTRACT.md` is implemented with real data (core by Person 2; analytics, mood links, wrapped, leaderboard and the demo seed by Person 3).
`POST /api/auth/demo` resets the shared demo user to a fresh 90-day history on every sign-in.

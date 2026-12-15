# HabitFlow — REST API Contract

This is the contract the **Express backend (Person 2) must implement**. The frontend already runs against a mock
that implements it exactly (`frontend/src/services/mockTransport.js`), so every route, status code, validation rule and
JSON shape below is *executable documentation*: if the real backend returns the same thing, the UI works with no change.

Real example responses are in [`docs/samples/`](./samples) (generated from the engine, so they are accurate).
Business rules (XP, streaks, achievements, insights) are in [ALGORITHMS.md](./ALGORITHMS.md);
the reference implementation is `frontend/src/services/engine.js` (pure functions — port them 1:1).

## Conventions

| Topic | Rule |
|---|---|
| Base URL | `VITE_API_URL` (e.g. `http://localhost:4000`). All paths start with `/api`. |
| Format | JSON in/out, `Content-Type: application/json`. Exception: `GET /api/analytics/export` returns `text/csv`. |
| Auth | `Authorization: Bearer <token>` on every route except register / login / demo. JWT, 7-day expiry, password hashed with bcrypt. |
| Dates | Calendar dates are strings `yyyy-MM-dd` (the user's **local** day). Never use timestamps for a "day". |
| "Today" | The client sends header **`X-Client-Date: yyyy-MM-dd`** on every request. The server MUST use it as "today" (fall back to the server date if absent). This avoids UTC-vs-local-day bugs. |
| Weekdays | `0=Sun … 6=Sat` (JS `getDay`). Habit `schedule` is an array of these. |
| CORS | Allow the frontend origin (env `CORS_ORIGIN`) and the headers `Authorization`, `Content-Type`, `X-Client-Date`. |
| IDs | Strings (UUID). |

### Error shape (every non-2xx)

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Validation failed", "fields": { "name": "Name must be 1–60 characters" } } }
```

`fields` is optional (field → message). The UI reads `error.message` and `error.fields`.

| Status | When |
|---|---|
| 400 | validation failed / bad date / outside edit window |
| 401 | missing, invalid or expired token, or wrong credentials on login (UI auto-logs-out on 401) |
| 404 | resource not found **or belongs to another user** (never reveal other users' data) |
| 409 | duplicate email on register |

All data routes are scoped to the authenticated user: every query filters by `user_id`.

## Endpoints

### Auth

| Method & path | Body | Success | Notes |
|---|---|---|---|
| `POST /api/auth/register` | `{ name, email, password, lang? }` | `201` `{ token, user }` | name ≥ 2 chars, valid email, password ≥ 8. Email lower-cased & unique → `409`. New user has `prefs = { lang, onboarded:false }`. |
| `POST /api/auth/login` | `{ email, password }` | `{ token, user }` | wrong email *or* password → `401 "Incorrect email or password"` (same message for both). |
| `POST /api/auth/demo` | `{ lang }` (`"en"`/`"tr"`) | `{ token, user }` | Creates/resets the shared demo user (`demo@habitflow.app`) with 90 days of seeded data. Port `seed.js` (see ALGORITHMS §9). `user.isDemo = true`, `prefs.onboarded = true`. |
| `GET /api/auth/me` | – | `user` | |
| `PATCH /api/auth/me` | `{ name?, prefs? }` | `user` | `prefs` is **merged** (`lang`, `theme`, `onboarded`, …). name ≥ 2 chars. |

`user` = `{ id, name, email, createdAt, isDemo, prefs }` — never include the password hash.

### Habits

| Method & path | Body | Success |
|---|---|---|
| `GET /api/habits` | – | `{ habits: Habit[] }` (non-archived) |
| `POST /api/habits` | HabitInput | `Habit` |
| `PUT /api/habits/:id` | HabitInput (partial OK) | `Habit` |
| `DELETE /api/habits/:id` | – | `{ deleted: true }` — **cascades**: logs, XP transactions and goals of that habit are deleted. |

`HabitInput`: `name` (1–60) · `icon` (string key) · `color` (hex) · `category` (`health|fitness|learning|mindfulness|productivity|social|creative|other`) ·
`difficulty` (`easy|medium|hard`) · `schedule` (non-empty int[] of 0–6) · `minutes` (int 1–600 or null).
`Habit` = HabitInput + `{ id, startDate, archived, createdAt, scheduledToday, doneToday, currentStreak, longestStreak, rate30, totalCompletions, xpIfDone }` (see `docs/samples/habits.list.json`).

### Completions (logs)

| Method & path | Body / query | Success |
|---|---|---|
| `POST /api/habits/:id/logs` | `{ date }` (default today) | `Reward` |
| `DELETE /api/habits/:id/logs/:date` | – | `{ removed: true, xpRemoved, totalXp, level }` |
| `GET /api/habits/:id/logs?from&to` | – | `{ logs: [{habitId,date}] }` |
| `GET /api/logs?from&to` | – | `{ logs: [{habitId,date}] }` (all habits, used by calendar) |

Rules: one log per (habit, date) — a repeat `POST` is **idempotent** and returns `{ duplicate:true, xpGained:0, … }` with `200`.
Errors (`400`): date in the future · date older than **7 days** · date before the habit's `startDate` · invalid format. `404` unknown habit / no completion to undo.
`Reward` = `{ duplicate, xpGained, base, bonus, streak, totalXp, level, leveledUp, newAchievements: string[] }` (see `complete.reward.json`).
Undo deletes the log **and its XP transaction** (so complete→undo→complete never farms XP).

### Analytics (read-only, all computed from logs)

| Path | Returns |
|---|---|
| `GET /api/analytics/overview` | dashboard payload: `xp{total,level,into,needed}`, `today{scheduled,done,rate}`, `week{rate,previousRate}`, `bestStreak`, `mood` (today's entry or null), `habits[]` |
| `GET /api/analytics/weekly` | `{ from, to, days[{date,scheduled,done,rate}], summary{scheduled,done,rate,previousRate,delta}, habits[{habitId,name,icon,color,scheduled,done,rate}] }` |
| `GET /api/analytics/monthly` | `{ from, to, days[], summary{scheduled,done,rate,activeDays}, habits[], weekdays[{day,rate,scheduled,done}] }` (last 30 days) |
| `GET /api/analytics/heatmap?from&to` | `{ days: [{date, scheduled, done, rate}] }` (default: last 119 days) |
| `GET /api/analytics/insights` | `{ insights:[{id,type,tone,params}], recommendations:[{id,type,params}] }` — structured (no sentences); the UI translates them (TR/EN) |
| `GET /api/analytics/export?from&to` | **`text/csv`**, header `date,habit,category,difficulty,xp` |

Exact shapes: `docs/samples/analytics.*.json`.

### Mood Lab

| Method & path | Body | Success |
|---|---|---|
| `GET /api/moods?from&to` | – | `{ moods: [{date,mood,energy,note}] }` |
| `PUT /api/moods/:date` | `{ mood:1-5, energy:1-5, note?≤280 }` | `{ mood, newAchievements }` — upsert; `400` for future date or older than **14 days**. |
| `GET /api/moods/links` | – | `{ links: [...] }` habit↔mood correlations (see ALGORITHMS §7; `moods.links.json`) |

### Goals

| Method & path | Body | Success |
|---|---|---|
| `GET /api/goals` | – | `{ goals: Goal[] }` |
| `POST /api/goals` | `{ title(2–80), type:"completions"|"streak", target(1–1000), habitId?, deadline? }` | `Goal` |
| `PUT /api/goals/:id` | same, partial OK | `Goal` |
| `DELETE /api/goals/:id` | – | `{ deleted:true }` |

`type:"streak"` requires `habitId`. `Goal` adds computed `{ current, percent, reached, daysLeft, habitName, habitIcon, startDate }` (see `goals.list.json`).

### Gamification & social

| Path | Returns |
|---|---|
| `GET /api/achievements` | `{ achievements: [{ key, icon, target, progress, unlocked, unlockedAt }] }` — always all 6, in fixed order |
| `GET /api/xp/history?limit=30` | `{ total, level, items:[{id,habitId,date,base,bonus,amount,habit,icon}], xpBase }` newest first |
| `GET /api/leaderboard/weekly` | `{ from, to, entries:[{rank,userId,name,xp,isMe}] }` — XP earned in the last 7 days across users. (The mock adds 5 fake rivals; the real one ranks real users. Keep the demo user's rivals if the board would be empty.) |
| `GET /api/wrapped/weekly` | `{ from, to, completions, scheduled, rate, days[], bestDay, topHabit, streak, xpGained, level, avgMood, avgEnergy, moodLink, newAchievements }` (`wrapped.weekly.json`) |
| `GET /api/notifications` | `{ notifications:[{id,type,date,params}] }` — computed on the fly, nothing stored. Types: `streak_risk`, `goal_reached`, `goal_close`, `achievement`. |

## Implementation status
Implemented in `backend/` by Person 2. These answer with a **fixed example** for now (Person 3 replaces them with real calculations):
`GET /api/analytics/weekly|monthly|heatmap|insights`, `GET /api/moods/links`, `GET /api/wrapped/weekly`, `GET /api/leaderboard/weekly` (real XP among made-up rivals), `POST /api/auth/demo` (signs in an empty demo user, no 90-day seed yet).
`GET /api/analytics/overview` is real because the dashboard needs it.

## Suggested database tables (PostgreSQL / MySQL / SQLite — any)

`users(id, name, email UNIQUE, password_hash, prefs JSON, is_demo, created_at)` ·
`habits(id, user_id→users, name, icon, color, category, difficulty, schedule JSON/int[], minutes, start_date, archived, created_at)` ·
`habit_logs(id, habit_id→habits ON DELETE CASCADE, user_id, log_date, UNIQUE(habit_id, log_date))` ·
`xp_transactions(id, user_id, habit_id→habits ON DELETE CASCADE, log_date, base, bonus, amount, UNIQUE(habit_id, log_date))` ·
`mood_entries(id, user_id, entry_date, mood, energy, note, UNIQUE(user_id, entry_date))` ·
`goals(id, user_id, habit_id NULL→habits ON DELETE CASCADE, title, type, target, deadline, start_date)` ·
`achievements(id, user_id, key, unlocked_at, UNIQUE(user_id, key))`.

Streaks, levels, rates, insights and notifications are **derived** — compute them from these tables, don't store them.

## Switching the frontend to the real API

1. Backend running (e.g. `http://localhost:4000`).
2. In `frontend/.env`: `VITE_USE_MOCK=false` and `VITE_API_URL=http://localhost:4000`.
3. Restart `npm run dev`. No UI code changes. **It is all-or-nothing** — the mock's analytics read the mock's own storage, so you cannot switch only some modules. Implement all routes (or the ones you skip will 404 in the UI).
4. Quick check: register → onboarding → complete a habit (XP toast) → refresh → data persists.

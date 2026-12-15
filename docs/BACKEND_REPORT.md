# Report notes — Backend (Person 2)

> Material for the "Backend & Database" chapter of report.pdf. Edit it in your own words, you will present this part.

## 1. Technology
Node.js + Express 5, PostgreSQL via the `pg` driver with plain SQL (parameterised queries), JWT (`jsonwebtoken`), `bcryptjs`,
`helmet`, `cors`, `express-rate-limit`. Tests with Vitest + Supertest on a real PostgreSQL database.

## 2. Database design
Seven tables (`backend/sql/schema.sql`). Everything the UI shows as a number (streak, level, rates, insights) is **derived** from these, never stored.

```mermaid
erDiagram
  users ||--o{ habits : owns
  users ||--o{ mood_entries : logs
  users ||--o{ goals : sets
  users ||--o{ achievements : unlocks
  habits ||--o{ habit_logs : "completed on"
  habits ||--o{ xp_transactions : "pays"
  habits ||--o{ goals : "target of (optional)"
  users { uuid id PK  string email UK  string password_hash  jsonb prefs  bool is_demo }
  habits { uuid id PK  uuid user_id FK  string name  string difficulty  smallint[] schedule  date start_date }
  habit_logs { uuid habit_id PK_FK  date log_date PK }
  xp_transactions { uuid habit_id PK_FK  date log_date PK  int base  int bonus  int amount }
  mood_entries { uuid user_id PK_FK  date entry_date PK  smallint mood  smallint energy }
  goals { uuid id PK  uuid habit_id FK  string type  int target  date deadline }
  achievements { uuid user_id PK_FK  string key PK  date unlocked_at }
```

Design decisions worth saying out loud:
- **Composite primary keys** `(habit_id, log_date)` make "one completion per habit per day" a database guarantee, not just code.
- **`ON DELETE CASCADE`**: deleting a habit removes its logs, XP and goals automatically.
- **CHECK constraints** (difficulty, mood 1–5, goal target) so bad data cannot get in even if the code has a bug.
- **Dates are `DATE` columns, not timestamps**: a "day" is the user's local day, sent by the client in `X-Client-Date`.

## 3. API
31 endpoints in 8 groups: auth (5), habits (4), completions (3), calendar logs (1), goals (4), moods (3), analytics (6), gamification (achievements, XP history, notifications, leaderboard, wrapped = 5). Full list: `docs/API_CONTRACT.md`.
Every error has the same shape `{ error: { code, message, fields } }`; status codes 400 / 401 / 404 / 409 / 429 / 500.

## 4. Security measures
| Threat | Defence |
|---|---|
| Stolen database | Passwords stored only as **bcrypt** hashes (cost 10) |
| Forged login | **JWT** signed with `JWT_SECRET`, 7-day expiry, user re-loaded from the DB on every request |
| Password guessing | **Rate limit**: 10 logins / 15 min and 10 sign-ups / hour per IP; same error for wrong email and wrong password; constant-time compare against a dummy hash when the email doesn't exist |
| SQL injection | Every query uses `$1, $2…` placeholders; malformed ids answer 404 before reaching SQL |
| Reading other users' data | Every query filters by `user_id`; foreign ids answer **404** (not 403) so existence isn't revealed |
| XSS / clickjacking / sniffing | `helmet` security headers; `x-powered-by` removed |
| Other websites calling the API | **CORS** allows only the origins in `CORS_ORIGIN` |
| Huge payloads | JSON body limited to 100 kb |
| Secrets in Git | All secrets come from environment variables; `.env` is git-ignored, `.env.example` is committed |
| Race conditions | Writes run in a transaction and lock the user row (`SELECT … FOR UPDATE`) |

## 5. How XP, streaks and badges are applied
Rules live in one pure-function file, `src/lib/engine.js` (documented in `docs/ALGORITHMS.md`). A write loads the user's data, runs the rule function, then saves only the difference.
- XP = base (20/40/60) + min(streak × 2, 30); one XP row per (habit, day); **undo deletes it**, so complete → undo → complete cannot farm XP.
- Streak walks back over *scheduled* days only; a pending today does not break it.
- Badges are granted in the same request that earns them and are never revoked.

## 6. Challenges and how they were handled
Risks we designed against (not bugs we shipped):
1. **UTC vs local day.** The server clock is UTC, so around midnight "today" would be wrong for a user in Turkey. → The browser sends `X-Client-Date`, the server uses it.
2. **Double taps could pay XP twice.** → composite primary key + a transaction with a row lock; a test fires three simultaneous requests and checks that only one pays.
3. **`DATE` columns arrive as JavaScript `Date` objects** (shifted by time zone). → a type parser returns plain `yyyy-MM-dd` strings.
4. **bcrypt only reads 72 bytes** of a password. → the API rejects longer ones instead of silently truncating.

Problems that actually came up while building:
5. **Parallel queries inside a transaction.** One transaction = one connection = one query at a time; `Promise.all` printed a driver deprecation warning. → queries run sequentially.
6. **Documentation drift:** the API contract listed habit categories the UI doesn't use; found while writing validation and fixed in `API_CONTRACT.md`.

## 7. Testing
`npm test` → 33 tests on a real PostgreSQL database: auth & token tampering, validation, ownership (user A cannot touch user B), idempotent completion, simultaneous taps, undo, streak and streak-break, cascade delete, goals, moods and badges, CSV escaping, notifications, helmet/CORS, SQL-injection text, oversized body.
Browser end-to-end (frontend built with `VITE_USE_MOCK=false`): register → onboarding → complete/undo → quick add → edit/delete → goal → every page → CSV → login/logout, 22 checks passed.
**Screenshots to take for the report:** `npm test` output, one request/response in Postman or `curl` (e.g. register and `POST …/logs`), the tables in Neon's SQL editor, the frontend running against `localhost:4000`.

## 8. How to run
See `backend/README.md`.

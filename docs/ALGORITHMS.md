# HabitFlow — Algorithms & Business Rules

Reference implementation: `frontend/src/services/engine.js` (pure JS functions, covered by `engine.test.js`).
**The backend must reproduce these rules exactly** — the UI is built around them. Dates are `yyyy-MM-dd` local-day strings;
weekdays are `0=Sun … 6=Sat`. A habit is *scheduled* on a date if that date's weekday is in `habit.schedule` **and** the date ≥ `habit.startDate`.

## 1. Completion rate
`rate = round(100 · done / scheduled)` over a date range, counting every (habit, scheduled day) slot. `null` if `scheduled = 0`.
Used for the day ring, weekly/monthly charts, heatmap, per-habit `rate30`.

## 2. Current streak
Walk backwards from `ref` (today) **over the habit's scheduled days only**:
- completed scheduled day → `+1`
- unscheduled day → ignored (never breaks the streak)
- scheduled **today** not done yet → skipped (the day isn't over)
- any *earlier* scheduled day not done → stop.

Stops at `startDate`. Example: schedule Mon/Wed/Fri, done Mon+Wed+Fri+Mon, today = Tue → streak 4.

## 3. Longest streak
Scan from `startDate` to today, counting runs of consecutive **scheduled** days that were completed; a missed scheduled day resets the run (today, if still pending, does not reset). Return the max run.

## 4. XP, levels, undo
- `base`: easy **20**, medium **40**, hard **60**.
- `bonus = min(streak × 2, 30)` where `streak` is the streak **including** the completion being recorded.
- `xp = base + bonus`; one `xp_transactions` row per (habit, date) (`UNIQUE`).
- `level = floor(totalXp / 250) + 1`; progress bar = `totalXp % 250` of `250`.
- **Idempotent**: completing an already-completed (habit, date) returns `duplicate:true, xpGained:0` and writes nothing.
- **Undo** deletes the log *and* its xp transaction → no XP farming by complete/undo loops.
- **Edit window**: completions only for `startDate ≤ date ≤ today` and not older than **7 days**. Moods: not future, not older than **14 days**.
- Deleting a habit cascades to its logs, xp transactions and goals (XP from deleted habits disappears).

## 5. Achievements (never revoked once unlocked; granted inside the same request that caused them)
| key | unlocks when | `progress` shown |
|---|---|---|
| `first_step` | ≥ 1 completion | min(total logs, 1) |
| `on_fire` | any habit's current streak ≥ 7 | min(best streak, 7) |
| `unstoppable` | any habit's current streak ≥ 30 | min(best streak, 30) |
| `habit_master` | ≥ 100 completions in total | min(total logs, 100) |
| `perfectionist` | a **finished Mon–Sun week** with ≥ 5 scheduled slots at **100%** (look back 12 weeks) | best finished-week % |
| `mood_explorer` | ≥ 7 mood entries | min(entries, 7) |

Response of `POST …/logs` / `PUT /moods/:date` contains `newAchievements: [keys]` for the ones unlocked **by that call**.

## 6. Goals
- `type = "completions"`: count of logs (optionally only for `habitId`) with `date ≥ goal.startDate`.
- `type = "streak"`: the habit's **current streak**.
- `percent = min(100, round(100·current/target))`, `reached = current ≥ target`, `daysLeft = deadline − today` (null without deadline).

## 7. Mood ↔ habit links (the "Mood Lab" signature feature)
Window: last **60 days** of mood entries. For every habit, split mood days that were *scheduled* for that habit into **done** vs **skipped**.
Only if both sides have **≥ 3 samples**, emit `{ moodWith, moodWithout, moodDiff = with − without, energyDiff, nWith, nWithout }` (1-decimal rounding), sorted by `|moodDiff|` desc.
This is correlation, not causation — the UI says so.

## 8. Smart insights (rule-based — **no AI API**)
Return structured `{id, type, tone, params}`; the UI turns them into TR/EN sentences. If total logs < 3 → a single `no_data` item.
1. `best_habit` — highest 30-day rate (habits with ≥ 4 scheduled slots). `weakest_habit` if lowest rate < 75 (+ rec `rec_lighten` if < 55).
2. `best_weekday` / `worst_weekday` — over the last 56 days, weekdays with ≥ 3 slots; emitted only if the gap ≥ 12 points (+ rec `rec_hard_on_best_day`).
3. `week_delta` — last 7 days vs the 7 before (percentage points).
4. `mood_link` — up to 2 links with `|moodDiff| ≥ 0.4` (+ rec `rec_mood` for the best positive one).
5. `streak_milestone` — streak 3–6 → target 7; streak 25–29 → target 30.
6. `goal_close` — goal ≥ 80% and not reached.
Fallback recommendation `rec_keep_going`.

## 9. Notifications (computed on the fly, nothing stored)
- `streak_risk` — habit scheduled today, not done, current streak ≥ 3.
- `goal_reached` / `goal_close` (≥ 80%).
- `achievement` — unlocked within the last 7 days.
Sorted by date desc.

## 10. Weekly Wrapped
Window = last 7 days ending today. Contains totals, per-day stats, best day (most completions), top habit (most completions), best current streak,
XP earned in the window, level, average mood/energy, the best positive mood link, achievements unlocked in the window.

## 11. CSV export
Header `date,habit,category,difficulty,xp`; one row per completion in `[from, to]`, sorted by date; RFC-4180 escaping (quote fields containing `,` `"` or newline, double the quotes).

## 12. Demo account (`POST /api/auth/demo`)
Reference: `frontend/src/services/seed.js`. 5 habits (run, read, water, study, meditate), 90 days of history generated with a **seeded** random generator and replayed **through the same completion/mood functions** (so XP and badges are always consistent), 3 goals, mood entries.
Requirements the demo must meet: water streak ≥ 30 (unlocks *Unstoppable*), today partly done (so the dashboard looks alive), *Perfectionist* left locked. Simplest backend approach: port `seed.js` and call your own completion logic.

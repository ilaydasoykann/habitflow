# Report section — Frontend (draft, Person 1)

> Draft text for the "Frontend" chapter of report.pdf. Edit freely; screenshots go where marked.

## 1. Overview
HabitFlow's frontend is a single-page application built with **React 19 + Vite** and styled with **Tailwind CSS** (design tokens as CSS variables → light/dark/system theme). Routing is handled by React Router; charts use Recharts; animations use framer-motion; icons come from lucide-react.

## 2. Architecture
- **Pages** (`src/pages`): Landing, Login/Register, Onboarding, Dashboard, Habits (full CRUD), Calendar, Goals (full CRUD), Analytics, Mood Lab, Weekly Wrapped, Achievements, Leaderboard, Settings, printable Report.
- **State**: React Context for auth, theme, i18n, toasts and a data-refresh version; no global store needed.
- **API layer**: every call goes through `src/services/api.js`. It maps 1:1 to the REST contract (`docs/API_CONTRACT.md`) and uses either the real HTTP transport or a built-in mock, selected by `VITE_USE_MOCK`. This let the frontend be completed and demoed before the backend existed.
- **Protected routes** redirect to `/login`, and to `/onboarding` for new users.
- **Responsive**: sidebar on desktop, top bar + bottom tab bar + drawer on mobile.

## 3. Standout features
1. **Mood Lab** — daily mood/energy check-in, with rule-based correlations between habits and mood (needs ≥ 3 samples per side).
2. **Weekly Wrapped** — a Spotify-Wrapped-style story summarising the week.
3. **Natural-language quick add** — type "weekdays 20 min read" (TR/EN) and a live preview shows the parsed habit.
4. **Command palette** (Ctrl/⌘ + K) — navigate, toggle theme/language, add or complete habits from the keyboard.
5. **Gamification** — XP, levels, streak bonus, 6 achievements, confetti, weekly leaderboard.
6. **Smart insights** — rule-based, explainable (no external AI).
7. **Export** — CSV download and a print-ready monthly report (Save as PDF).
8. **Bilingual TR/EN**, dark/light theme, one-click **demo account** with 90 days of data.

## 4. Quality
- 28 automated tests (Vitest): streak/XP/achievement rules, quick-add parser, and an i18n test that guarantees TR and EN have identical keys and that every key used in the code exists.
- Production build verified; flows tested end-to-end in a real browser (register, onboarding, complete/undo, quick add, CRUD, goals, command palette, CSV export, sign-out, TR + dark mode, mobile viewport).

## 5. Screenshots to include
Landing · Dashboard (light + dark) · Calendar · Analytics · Mood Lab · Weekly Wrapped · Mobile dashboard · Command palette.

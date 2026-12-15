-- HabitFlow database schema (PostgreSQL). Safe to run more than once.
-- Streaks, levels, rates and insights are DERIVED from these tables, never stored.

CREATE TABLE IF NOT EXISTS users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          VARCHAR(80)  NOT NULL,
  email         VARCHAR(160) NOT NULL UNIQUE,          -- stored lower-case
  password_hash TEXT         NOT NULL,                 -- bcrypt, never the plain password
  prefs         JSONB        NOT NULL DEFAULT '{}'::jsonb, -- { lang, theme, onboarded, ... }
  is_demo       BOOLEAN      NOT NULL DEFAULT FALSE,
  created_at    DATE         NOT NULL DEFAULT CURRENT_DATE
);

CREATE TABLE IF NOT EXISTS habits (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name       VARCHAR(60) NOT NULL,
  icon       VARCHAR(40) NOT NULL DEFAULT 'sparkles',
  color      VARCHAR(16) NOT NULL DEFAULT '#16a37a',
  category   VARCHAR(20) NOT NULL DEFAULT 'other',
  difficulty VARCHAR(10) NOT NULL DEFAULT 'medium' CHECK (difficulty IN ('easy','medium','hard')),
  schedule   SMALLINT[]  NOT NULL,                     -- weekdays, 0=Sun .. 6=Sat
  minutes    INTEGER CHECK (minutes IS NULL OR (minutes BETWEEN 1 AND 600)),
  start_date DATE        NOT NULL,
  archived   BOOLEAN     NOT NULL DEFAULT FALSE,
  created_at DATE        NOT NULL DEFAULT CURRENT_DATE
);
CREATE INDEX IF NOT EXISTS idx_habits_user ON habits(user_id);

-- One completion per (habit, day).
CREATE TABLE IF NOT EXISTS habit_logs (
  habit_id UUID NOT NULL REFERENCES habits(id) ON DELETE CASCADE,  -- deleting a habit deletes its logs
  user_id  UUID NOT NULL REFERENCES users(id)  ON DELETE CASCADE,
  log_date DATE NOT NULL,
  PRIMARY KEY (habit_id, log_date)
);
CREATE INDEX IF NOT EXISTS idx_logs_user_date ON habit_logs(user_id, log_date);

-- One XP transaction per (habit, day). Undo deletes it, so complete -> undo -> complete never farms XP.
CREATE TABLE IF NOT EXISTS xp_transactions (
  habit_id UUID    NOT NULL REFERENCES habits(id) ON DELETE CASCADE,
  user_id  UUID    NOT NULL REFERENCES users(id)  ON DELETE CASCADE,
  log_date DATE    NOT NULL,
  base     INTEGER NOT NULL,
  bonus    INTEGER NOT NULL,
  amount   INTEGER NOT NULL,
  PRIMARY KEY (habit_id, log_date)
);
CREATE INDEX IF NOT EXISTS idx_xp_user_date ON xp_transactions(user_id, log_date);

CREATE TABLE IF NOT EXISTS mood_entries (
  user_id    UUID     NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  entry_date DATE     NOT NULL,
  mood       SMALLINT NOT NULL CHECK (mood   BETWEEN 1 AND 5),
  energy     SMALLINT NOT NULL CHECK (energy BETWEEN 1 AND 5),
  note       VARCHAR(280) NOT NULL DEFAULT '',
  PRIMARY KEY (user_id, entry_date)
);

CREATE TABLE IF NOT EXISTS goals (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  habit_id   UUID         REFERENCES habits(id) ON DELETE CASCADE,   -- deleting the habit deletes its goals
  title      VARCHAR(80)  NOT NULL,
  type       VARCHAR(12)  NOT NULL CHECK (type IN ('completions','streak')),
  target     INTEGER      NOT NULL CHECK (target BETWEEN 1 AND 1000),
  deadline   DATE,
  start_date DATE         NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_goals_user ON goals(user_id);

-- Achievements are never revoked once unlocked.
CREATE TABLE IF NOT EXISTS achievements (
  user_id     UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  key         VARCHAR(40) NOT NULL,
  unlocked_at DATE        NOT NULL,
  PRIMARY KEY (user_id, key)
);

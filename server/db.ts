import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import Database from "better-sqlite3";

export type AppDatabase = InstanceType<typeof Database>;

const schema = `
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    nickname TEXT NOT NULL COLLATE NOCASE UNIQUE,
    email TEXT NOT NULL COLLATE NOCASE UNIQUE,
    password_hash TEXT NOT NULL,
    bio TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    show_first_steps INTEGER NOT NULL DEFAULT 1 CHECK (show_first_steps IN (0, 1)),
    preferred_language TEXT NOT NULL DEFAULT 'javascript' CHECK (preferred_language IN ('javascript', 'python'))
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);

  CREATE TABLE IF NOT EXISTS activity (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK (kind IN ('profile_created', 'signed_in', 'profile_updated', 'settings_updated')),
    at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS activity_user_at ON activity(user_id, at DESC);

  CREATE TABLE IF NOT EXISTS attempts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    task_id TEXT NOT NULL,
    passed INTEGER NOT NULL CHECK (passed IN (0, 1)),
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS attempts_user_task ON attempts(user_id, task_id);

  CREATE TABLE IF NOT EXISTS completions (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    task_id TEXT NOT NULL,
    completed_at TEXT NOT NULL,
    attempts INTEGER NOT NULL,
    PRIMARY KEY (user_id, task_id)
  );

  CREATE TABLE IF NOT EXISTS badges (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    badge_id TEXT NOT NULL,
    awarded_at TEXT NOT NULL,
    PRIMARY KEY (user_id, badge_id)
  );

  CREATE TABLE IF NOT EXISTS drafts (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    task_id TEXT NOT NULL,
    code TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (user_id, task_id)
  );

  CREATE TABLE IF NOT EXISTS duels (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    language TEXT NOT NULL CHECK (language IN ('javascript', 'python')),
    difficulty INTEGER NOT NULL CHECK (difficulty IN (1, 2, 3)),
    task_id TEXT,
    status TEXT NOT NULL CHECK (status IN ('waiting', 'countdown', 'coding', 'finished')),
    creator_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    winner_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    started_at TEXT,
    study_ends_at TEXT,
    solve_ends_at TEXT,
    finished_at TEXT,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS duels_status ON duels(status);
  CREATE INDEX IF NOT EXISTS duels_code ON duels(code);

  CREATE TABLE IF NOT EXISTS duel_players (
    duel_id TEXT NOT NULL REFERENCES duels(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    ready INTEGER NOT NULL DEFAULT 0 CHECK (ready IN (0, 1)),
    passed INTEGER NOT NULL DEFAULT 0 CHECK (passed IN (0, 1)),
    solved_at TEXT,
    code TEXT NOT NULL DEFAULT '',
    joined_at TEXT NOT NULL,
    PRIMARY KEY (duel_id, user_id)
  );
  CREATE INDEX IF NOT EXISTS duel_players_user ON duel_players(user_id);

  CREATE TABLE IF NOT EXISTS duel_queue (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    language TEXT NOT NULL CHECK (language IN ('javascript', 'python')),
    difficulty INTEGER NOT NULL CHECK (difficulty IN (1, 2, 3)),
    joined_at TEXT NOT NULL
  );
`;

export function createDatabase(filename = process.env.DATABASE_PATH ?? resolve("data", "ruzdev.sqlite")): AppDatabase {
  if (filename !== ":memory:") mkdirSync(dirname(resolve(filename)), { recursive: true });

  const db = new Database(filename);
  db.pragma("foreign_keys = ON");
  if (filename !== ":memory:") db.pragma("journal_mode = WAL");
  db.exec(schema);
  const userColumns = db.prepare("PRAGMA table_info(users)").all() as { name: string }[];
  if (!userColumns.some((column) => column.name === "preferred_language")) {
    db.exec("ALTER TABLE users ADD COLUMN preferred_language TEXT NOT NULL DEFAULT 'javascript' CHECK (preferred_language IN ('javascript', 'python'))");
  }
  return db;
}

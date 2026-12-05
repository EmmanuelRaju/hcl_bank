import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import Database from "better-sqlite3";

export function initializeDatabase(db) {
  db.pragma("foreign_keys = ON");
  db.pragma("journal_mode = WAL");
  db.pragma("busy_timeout = 5000");
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      customer_id TEXT NOT NULL UNIQUE COLLATE NOCASE,
      display_name TEXT NOT NULL,
      phone_e164 TEXT,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      account_type TEXT NOT NULL,
      consented_at TEXT,
      consent_version TEXT,
      created_at TEXT NOT NULL
    );

    CREATE UNIQUE INDEX IF NOT EXISTS users_phone_e164_idx
      ON users(phone_e164) WHERE phone_e164 IS NOT NULL;

    CREATE TABLE IF NOT EXISTS accounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      account_number TEXT NOT NULL UNIQUE,
      account_type TEXT NOT NULL,
      balance_paise INTEGER NOT NULL DEFAULT 0 CHECK (balance_paise >= 0)
    );

    CREATE TABLE IF NOT EXISTS beneficiaries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      account_number TEXT NOT NULL,
      remarks TEXT NOT NULL DEFAULT ''
    );

    CREATE INDEX IF NOT EXISTS beneficiaries_account_id_idx
      ON beneficiaries(account_id);

    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      reference TEXT NOT NULL,
      remarks TEXT NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('CR', 'DR')),
      amount_paise INTEGER NOT NULL CHECK (amount_paise > 0),
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS transactions_account_created_idx
      ON transactions(account_id, created_at);

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      expires_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions(expires_at);

    CREATE TABLE IF NOT EXISTS otp_challenges (
      challenge_id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      phone_e164 TEXT NOT NULL,
      provider_sid TEXT NOT NULL,
      created_at TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      used_at TEXT
    );

    CREATE INDEX IF NOT EXISTS otp_challenges_user_idx
      ON otp_challenges(user_id, expires_at);
  `);
  const userColumns = new Set(
    db.pragma("table_info(users)").map((column) => column.name),
  );
  if (!userColumns.has("consented_at")) {
    db.exec("ALTER TABLE users ADD COLUMN consented_at TEXT");
  }
  if (!userColumns.has("consent_version")) {
    db.exec("ALTER TABLE users ADD COLUMN consent_version TEXT");
  }
  return db;
}

export function openDatabase(databasePath) {
  const resolvedPath = resolve(databasePath);
  mkdirSync(dirname(resolvedPath), { recursive: true });
  return initializeDatabase(new Database(resolvedPath));
}

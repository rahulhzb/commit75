import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

const DB_NAME = 'commit75.db';

let dbPromise: Promise<SQLiteDatabase> | null = null;

async function initializeDatabase(db: SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL;');
  await db.execAsync('PRAGMA foreign_keys = ON;');

  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS challenges (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      startDateKey TEXT NOT NULL,
      mode TEXT NOT NULL CHECK(mode IN ('flexible', 'strict')),
      createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS rules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      challengeId INTEGER NOT NULL,
      title TEXT NOT NULL,
      sortOrder INTEGER NOT NULL,
      createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (challengeId) REFERENCES challenges(id) ON DELETE CASCADE
    );
  `);

  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS checkins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      challengeId INTEGER NOT NULL,
      dateKey TEXT NOT NULL,
      completedRuleIdsJson TEXT NOT NULL DEFAULT '[]',
      note TEXT,
      createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updatedAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE (challengeId, dateKey),
      FOREIGN KEY (challengeId) REFERENCES challenges(id) ON DELETE CASCADE
    );
  `);

  await db.execAsync('CREATE INDEX IF NOT EXISTS idx_rules_challenge_id ON rules(challengeId);');
  await db.execAsync(
    'CREATE INDEX IF NOT EXISTS idx_checkins_challenge_id ON checkins(challengeId);'
  );
  await db.execAsync('CREATE INDEX IF NOT EXISTS idx_checkins_date_key ON checkins(dateKey);');
}

export async function getDb(): Promise<SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = openDatabaseAsync(DB_NAME).then(async (db) => {
      await initializeDatabase(db);
      return db;
    });
  }

  return dbPromise;
}

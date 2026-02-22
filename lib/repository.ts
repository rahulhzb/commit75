import { getDb } from '@/lib/db';

export type ChallengeMode = 'flexible' | 'strict';

export type Challenge = {
  id: number;
  title: string;
  startDateKey: string;
  mode: ChallengeMode;
  createdAt: string;
};

export type Rule = {
  id: number;
  challengeId: number;
  title: string;
  sortOrder: number;
};

export type CheckIn = {
  id: number;
  challengeId: number;
  dateKey: string;
  completedRuleIds: number[];
  note: string | null;
  updatedAt: string;
};

type CheckInRow = {
  id: number;
  challengeId: number;
  dateKey: string;
  completedRuleIdsJson: string;
  note: string | null;
  updatedAt: string;
};

function parseCompletedRuleIds(value: string): number[] {
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.filter((item): item is number => typeof item === 'number');
  } catch {
    return [];
  }
}

function mapCheckInRow(row: CheckInRow): CheckIn {
  return {
    id: row.id,
    challengeId: row.challengeId,
    dateKey: row.dateKey,
    completedRuleIds: parseCompletedRuleIds(row.completedRuleIdsJson),
    note: row.note,
    updatedAt: row.updatedAt,
  };
}

export async function getActiveChallenge(): Promise<Challenge | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<Challenge>(
    `SELECT id, title, startDateKey, mode, createdAt
     FROM challenges
     ORDER BY id DESC
     LIMIT 1;`
  );
  return row ?? null;
}

export async function createChallengeWithRules(
  title: string,
  startDateKey: string,
  mode: ChallengeMode,
  ruleTitles: string[]
): Promise<number> {
  const db = await getDb();
  const normalizedTitle = title.trim();
  const normalizedRules = ruleTitles.map((rule) => rule.trim()).filter(Boolean);

  if (!normalizedTitle) {
    throw new Error('Challenge title is required.');
  }

  if (normalizedRules.length === 0) {
    throw new Error('At least one rule is required.');
  }

  let challengeId: number | null = null;

  await db.withExclusiveTransactionAsync(async (tx) => {
    const challengeResult = await tx.runAsync(
      `INSERT INTO challenges (title, startDateKey, mode)
       VALUES (?, ?, ?);`,
      normalizedTitle,
      startDateKey,
      mode
    );

    challengeId = challengeResult.lastInsertRowId;

    for (const [index, ruleTitle] of normalizedRules.entries()) {
      await tx.runAsync(
        `INSERT INTO rules (challengeId, title, sortOrder)
         VALUES (?, ?, ?);`,
        challengeId,
        ruleTitle,
        index
      );
    }
  });

  if (!challengeId) {
    throw new Error('Unable to create challenge.');
  }

  return challengeId;
}

export async function getRules(challengeId: number): Promise<Rule[]> {
  const db = await getDb();
  return db.getAllAsync<Rule>(
    `SELECT id, challengeId, title, sortOrder
     FROM rules
     WHERE challengeId = ?
     ORDER BY sortOrder ASC, id ASC;`,
    challengeId
  );
}

export async function getCheckIn(challengeId: number, dateKey: string): Promise<CheckIn | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<CheckInRow>(
    `SELECT id, challengeId, dateKey, completedRuleIdsJson, note, updatedAt
     FROM checkins
     WHERE challengeId = ? AND dateKey = ?
     LIMIT 1;`,
    challengeId,
    dateKey
  );

  return row ? mapCheckInRow(row) : null;
}

export async function upsertCheckIn(
  challengeId: number,
  dateKey: string,
  completedRuleIds: number[],
  note?: string
): Promise<void> {
  const db = await getDb();
  const completedRuleIdsJson = JSON.stringify(completedRuleIds);
  const normalizedNote = note?.trim() || null;

  await db.runAsync(
    `INSERT INTO checkins (challengeId, dateKey, completedRuleIdsJson, note, updatedAt)
     VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
     ON CONFLICT(challengeId, dateKey)
     DO UPDATE SET
       completedRuleIdsJson = excluded.completedRuleIdsJson,
       note = excluded.note,
       updatedAt = CURRENT_TIMESTAMP;`,
    challengeId,
    dateKey,
    completedRuleIdsJson,
    normalizedNote
  );
}

const { createClient } = require('@libsql/client');

async function ensureColumn(db, tableName, columnName, columnType) {
  const info = await db.execute({ sql: `PRAGMA table_info(${tableName})`, args: [] });
  const exists = info.rows.some((row) => row.name === columnName);

  if (!exists) {
    await db.execute({ sql: `ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${columnType}`, args: [] });
    console.log(`Added ${tableName}.${columnName}`);
  } else {
    console.log(`Column ${tableName}.${columnName} already exists`);
  }
}

async function ensureReservationsStatusConstraint(db) {
  const result = await db.execute({
    sql: "SELECT sql FROM sqlite_master WHERE type='table' AND name='reservations'",
    args: [],
  });
  const currentSql = result.rows[0] && result.rows[0].sql;
  if (!currentSql) {
    console.log('Reservations table not found; skipping status constraint check.');
    return;
  }

  if (currentSql.includes("CHECK(status IN ('onayli', 'iptal', 'blok'))")) {
    console.log('Reservations status constraint already includes blok.');
    return;
  }

  if (!currentSql.includes("CHECK(status IN ('onayli', 'iptal'))")) {
    console.log('Unexpected reservations status constraint format; manual migration may be required.');
    return;
  }

  console.log('Updating reservations status constraint to include blok...');
  await db.execute({
    sql: `
      CREATE TABLE reservations_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        space_id INTEGER NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
        user_id INTEGER NOT NULL REFERENCES users(id),
        date TEXT NOT NULL,
        start_time TEXT NOT NULL,
        end_time TEXT NOT NULL,
        description TEXT,
        status TEXT NOT NULL DEFAULT 'onayli' CHECK(status IN ('onayli', 'iptal', 'blok')),
        series_id TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      )
    `,
    args: [],
  });
  await db.execute({
    sql: `
      INSERT INTO reservations_new (id, space_id, user_id, date, start_time, end_time, description, status, series_id, created_at)
      SELECT id, space_id, user_id, date, start_time, end_time, description,
        CASE WHEN status = 'blok' THEN 'blok' ELSE status END,
        series_id, created_at
      FROM reservations;
    `,
    args: [],
  });
  await db.execute({ sql: 'DROP TABLE reservations;', args: [] });
  await db.execute({ sql: 'ALTER TABLE reservations_new RENAME TO reservations;', args: [] });
  await db.execute({ sql: 'CREATE INDEX IF NOT EXISTS idx_reservations_space_date ON reservations(space_id, date);', args: [] });
  await db.execute({ sql: 'CREATE INDEX IF NOT EXISTS idx_reservations_series ON reservations(series_id);', args: [] });
  console.log('Reservations status constraint updated successfully.');
}

async function main() {
  const db = createClient({
    url: process.env.TURSO_DATABASE_URL || 'file:./.data/local.db',
    authToken: process.env.TURSO_AUTH_TOKEN,
  });

  await ensureColumn(db, 'spaces', 'equipment', 'TEXT');
  await ensureColumn(db, 'spaces', 'notes', 'TEXT');
  await ensureReservationsStatusConstraint(db);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

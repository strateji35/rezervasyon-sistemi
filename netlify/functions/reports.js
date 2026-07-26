const { getDb } = require('./_lib/db');
const { requireRole, json } = require('./_lib/auth');

exports.handler = async (event) => {
  const auth = requireRole(event, ['admin']);
  if (auth.error) return auth.error;
  const db = getDb();

  const totalReservations = await db.execute({ sql: 'SELECT COUNT(*) AS count FROM reservations', args: [] });
  const statusCounts = await db.execute({
    sql: 'SELECT status, COUNT(*) AS count FROM reservations GROUP BY status',
    args: [],
  });
  const topSpaces = await db.execute({
    sql: `
      SELECT spaces.id, spaces.name, units.name AS unit_name, spaces.type, COUNT(reservations.id) AS count
      FROM reservations
      JOIN spaces ON spaces.id = reservations.space_id
      JOIN units ON units.id = spaces.unit_id
      GROUP BY spaces.id
      ORDER BY count DESC
      LIMIT 10
    `,
    args: [],
  });
  const topUnits = await db.execute({
    sql: `
      SELECT units.id, units.name, COUNT(reservations.id) AS count
      FROM reservations
      JOIN spaces ON spaces.id = reservations.space_id
      JOIN units ON units.id = spaces.unit_id
      GROUP BY units.id
      ORDER BY count DESC
    `,
    args: [],
  });
  const blockedCount = await db.execute({
    sql: "SELECT COUNT(*) AS count FROM reservations WHERE status = 'blok'",
    args: [],
  });
  const busiestDays = await db.execute({
    sql: `
      SELECT date, COUNT(*) AS count
      FROM reservations
      GROUP BY date
      ORDER BY count DESC
      LIMIT 7
    `,
    args: [],
  });

  return json(200, {
    total_reservations: Number(totalReservations.rows[0]?.count || 0),
    blocked_reservations: Number(blockedCount.rows[0]?.count || 0),
    statuses: statusCounts.rows.map((row) => ({ status: row.status, count: Number(row.count) })),
    top_spaces: topSpaces.rows.map((row) => ({
      id: row.id,
      name: row.name,
      unit_name: row.unit_name,
      type: row.type,
      count: Number(row.count),
    })),
    top_units: topUnits.rows.map((row) => ({ id: row.id, name: row.name, count: Number(row.count) })),
    busiest_days: busiestDays.rows.map((row) => ({ date: row.date, count: Number(row.count) })),
  });
};

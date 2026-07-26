const { getDb } = require('./_lib/db');
const { requireRole, json } = require('./_lib/auth');

const WEEKDAY_NAMES = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

exports.handler = async (event) => {
  const auth = requireRole(event);
  if (auth.error) return auth.error;
  if (event.httpMethod !== 'GET') {
    return json(405, { error: 'Desteklenmeyen metod' });
  }

  const q = event.queryStringParameters || {};
  const spaceId = q.space_id;
  const dateStart = q.date_start;
  const dateEnd = q.date_end;

  if (!spaceId) return json(400, { error: 'space_id gerekli' });
  if (!dateStart || !dateEnd) return json(400, { error: 'date_start ve date_end gerekli' });

  const db = getDb();
  const spaceResult = await db.execute({
    sql: 'SELECT spaces.id, spaces.name, spaces.equipment, spaces.notes, units.name AS unit_name FROM spaces JOIN units ON units.id = spaces.unit_id WHERE spaces.id = ?',
    args: [spaceId],
  });
  const space = spaceResult.rows[0];
  if (!space) return json(404, { error: 'Alan bulunamadı' });

  const reservationResult = await db.execute({
    sql: `
      SELECT reservations.id, reservations.date, reservations.start_time, reservations.end_time,
             reservations.description, reservations.status, users.full_name AS reserved_by
      FROM reservations
      JOIN users ON users.id = reservations.user_id
      WHERE reservations.space_id = ?
        AND reservations.date >= ?
        AND reservations.date <= ?
        AND reservations.status IN ('onayli', 'blok')
      ORDER BY reservations.date, reservations.start_time
    `,
    args: [spaceId, dateStart, dateEnd],
  });

  const grouped = WEEKDAY_NAMES.map((name, weekday) => ({ weekday, weekday_name: name, reservations: [] }));

  for (const row of reservationResult.rows) {
    const weekday = new Date(row.date + 'T00:00:00').getDay();
    grouped[weekday].reservations.push({
      id: row.id,
      date: row.date,
      start_time: row.start_time,
      end_time: row.end_time,
      description: row.description,
      reserved_by: row.reserved_by,
      status: row.status,
    });
  }

  return json(200, {
    space: {
      id: space.id,
      name: space.name,
      unit_name: space.unit_name,
    },
    schedule: grouped,
  });
};
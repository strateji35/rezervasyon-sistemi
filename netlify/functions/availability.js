const { getDb } = require('./_lib/db');
const { requireRole, json } = require('./_lib/auth');
const { datesForWeekday, datesBetween } = require('./_lib/availability-helpers');

const SPACE_TYPES = ['sinif', 'lab', 'konferans', 'toplanti'];

exports.handler = async (event) => {
  const auth = requireRole(event);
  if (auth.error) return auth.error;
  if (event.httpMethod !== 'GET') {
    return json(405, { error: 'Desteklenmeyen metod' });
  }

  const q = event.queryStringParameters || {};
  const type = q.type;
  const capacityMin = q.capacity_min !== undefined ? Number(q.capacity_min) : undefined;
  const capacityMax = q.capacity_max !== undefined ? Number(q.capacity_max) : undefined;
  const startTime = q.start_time;
  const endTime = q.end_time;
  const mode = q.mode;

  if (!startTime || !endTime) {
    return json(400, { error: 'start_time ve end_time gerekli' });
  }
  if (!mode || !['date', 'weekly', 'range', 'weekday'].includes(mode)) {
    return json(400, { error: 'mode=date, mode=weekly, mode=range veya mode=weekday olmalı' });
  }

  const db = getDb();
  const conditions = [];
  const args = [];

  if (type) {
    if (!SPACE_TYPES.includes(type)) {
      return json(400, { error: 'Geçersiz tip' });
    }
    conditions.push('spaces.type = ?');
    args.push(type);
  }

  if (capacityMin !== undefined) {
    if (Number.isNaN(capacityMin)) {
      return json(400, { error: 'capacity_min geçerli bir sayı olmalı' });
    }
    conditions.push('spaces.capacity >= ?');
    args.push(capacityMin);
  }

  if (capacityMax !== undefined) {
    if (Number.isNaN(capacityMax)) {
      return json(400, { error: 'capacity_max geçerli bir sayı olmalı' });
    }
    conditions.push('spaces.capacity <= ?');
    args.push(capacityMax);
  }

  if (mode === 'date') {
    const date = q.date;
    if (!date) {
      return json(400, { error: 'date gerekli' });
    }
    conditions.push(`NOT EXISTS (
      SELECT 1 FROM reservations
      WHERE reservations.space_id = spaces.id
        AND status IN ('onayli', 'blok')
        AND date = ?
        AND NOT (end_time <= ? OR start_time >= ?)
    )`);
    args.push(date, startTime, endTime);
  }

  if (mode === 'weekly' || mode === 'weekday') {
    const weekday = q.weekday;
    let dateStart = q.date_start;
    let dateEnd = q.date_end;
    if (weekday === undefined) {
      return json(400, { error: 'weekday gerekli' });
    }

    if (mode === 'weekday') {
      const today = new Date();
      if (!dateStart) {
        dateStart = today.toISOString().slice(0, 10);
      }
      if (!dateEnd) {
        const future = new Date(today.getTime() + 28 * 24 * 60 * 60 * 1000);
        dateEnd = future.toISOString().slice(0, 10);
      }
    } else {
      if (dateStart === undefined || dateEnd === undefined) {
        return json(400, { error: 'weekday, date_start ve date_end gerekli' });
      }
    }

    const candidateDates = datesForWeekday(dateStart, dateEnd, weekday);
    if (candidateDates.length === 0) {
      return json(200, []);
    }
    const placeholders = candidateDates.map(() => '?').join(', ');
    conditions.push(`NOT EXISTS (
      SELECT 1 FROM reservations
      WHERE reservations.space_id = spaces.id
        AND status IN ('onayli', 'blok')
        AND date IN (${placeholders})
        AND NOT (end_time <= ? OR start_time >= ?)
    )`);
    args.push(...candidateDates, startTime, endTime);
  }

  if (mode === 'range') {
    const dateStart = q.date_start;
    const dateEnd = q.date_end;
    if (!dateStart || !dateEnd) {
      return json(400, { error: 'date_start ve date_end gerekli' });
    }

    const candidateDates = datesBetween(dateStart, dateEnd);
    if (candidateDates.length === 0) {
      return json(200, []);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const sql = `
      SELECT spaces.id, spaces.name, spaces.type, spaces.capacity, spaces.equipment, spaces.notes, units.name AS unit_name
      FROM spaces
      JOIN units ON units.id = spaces.unit_id
      ${where}
      ORDER BY units.name, spaces.name
    `;
    const spacesResult = await db.execute({ sql, args });
    if (!spacesResult.rows.length) {
      return json(200, []);
    }

    const spaceIds = spacesResult.rows.map((space) => space.id);
    const placeholders = spaceIds.map(() => '?').join(', ');
    const reservationResult = await db.execute({
      sql: `
        SELECT space_id, date
        FROM reservations
        WHERE status IN ('onayli', 'blok')
          AND date >= ?
          AND date <= ?
          AND NOT (end_time <= ? OR start_time >= ?)
          AND space_id IN (${placeholders})
      `,
      args: [dateStart, dateEnd, startTime, endTime, ...spaceIds],
    });

    const reserved = new Map();
    for (const row of reservationResult.rows) {
      const dates = reserved.get(row.space_id) || new Set();
      dates.add(row.date);
      reserved.set(row.space_id, dates);
    }

    const availableSpaces = spacesResult.rows
      .map((space) => {
        const usedDates = reserved.get(space.id) || new Set();
        const free_dates = candidateDates.filter((date) => !usedDates.has(date));
        return { ...space, free_dates };
      })
      .filter((space) => space.free_dates.length > 0);

    return json(200, availableSpaces);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const sql = `
    SELECT spaces.id, spaces.name, spaces.type, spaces.capacity, spaces.equipment, spaces.notes, units.name AS unit_name
    FROM spaces
    JOIN units ON units.id = spaces.unit_id
    ${where}
    ORDER BY units.name, spaces.name
  `;

  const result = await db.execute({ sql, args });
  return json(200, result.rows);
};

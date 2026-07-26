const { json } = require('./auth');

async function hasConflict(db, spaceId, date, startTime, endTime, excludeId = null) {
  const result = await db.execute({
    sql: `
      SELECT id FROM reservations
      WHERE space_id = ? AND date = ? AND status IN ('onayli', 'blok')
        AND NOT (end_time <= ? OR start_time >= ?)
        ${excludeId ? 'AND id != ?' : ''}
    `,
    args: excludeId
      ? [spaceId, date, startTime, endTime, excludeId]
      : [spaceId, date, startTime, endTime],
  });
  return result.rows.length > 0;
}

function datesForWeekday(dateStart, dateEnd, weekday) {
  const dates = [];
  const cursor = new Date(dateStart + 'T00:00:00');
  const end = new Date(dateEnd + 'T00:00:00');
  while (cursor <= end) {
    if (cursor.getDay() === Number(weekday)) {
      dates.push(cursor.toISOString().slice(0, 10));
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  return dates;
}

function datesBetween(dateStart, dateEnd) {
  const dates = [];
  const cursor = new Date(dateStart + 'T00:00:00');
  const end = new Date(dateEnd + 'T00:00:00');
  while (cursor <= end) {
    dates.push(cursor.toISOString().slice(0, 10));
    cursor.setDate(cursor.getDate() + 1);
  }
  return dates;
}

module.exports = {
  hasConflict,
  datesForWeekday,
  datesBetween,
};

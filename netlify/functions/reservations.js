// GET    /api/reservations                 -> tüm rezervasyonları listeler (fakülte geneli, herkes görür)
//         opsiyonel query: ?space_id=..&from=YYYY-MM-DD&to=YYYY-MM-DD
//
// POST   /api/reservations                  -> yeni rezervasyon oluşturur (admin veya ilgili birimin yazarı)
//         Tekil:    { space_id, date, start_time, end_time, description }
//         Tekrarlı: { space_id, recurring: true, weekday (0=Pazar..6=Cumartesi),
//                     date_start, date_end, start_time, end_time, description }
//         Tekrarlı istekte çakışan haftalar atlanır, geri kalanı kaydedilir; cevapta bildirilir.
//
// PATCH  /api/reservations?id=..            -> tek bir kaydı günceller (tarih/saat/açıklama)
//         Seri içinde olsa da yalnızca bu tek hafta etkilenir.
//
// DELETE /api/reservations?id=..            -> tek bir kaydı iptal eder (durum='iptal')
//         Seri içinde olsa da yalnızca bu tek hafta etkilenir.

const crypto = require('crypto');
const { getDb } = require('./_lib/db');
const { requireRole, json } = require('./_lib/auth');
const { hasConflict, datesForWeekday } = require('./_lib/availability-helpers');

// Bir kullanıcının belirli bir alana (space) yazma yetkisi var mı?
// Admin: her zaman evet. Yazar: sadece kendi atandığı birime ait alanlara.
async function canWriteToSpace(db, user, spaceId) {
  if (user.role === 'admin') return true;
  if (user.role !== 'yazar') return false;

  const space = await db.execute({ sql: 'SELECT unit_id FROM spaces WHERE id = ?', args: [spaceId] });
  if (!space.rows[0]) return false;

  const assignment = await db.execute({
    sql: 'SELECT 1 FROM unit_assignments WHERE user_id = ? AND unit_id = ?',
    args: [user.id, space.rows[0].unit_id],
  });
  return assignment.rows.length > 0;
}

async function ensureSpaceExists(db, spaceId) {
  const result = await db.execute({ sql: 'SELECT id FROM spaces WHERE id = ?', args: [spaceId] });
  return result.rows.length > 0;
}

exports.handler = async (event) => {
  const auth = requireRole(event); // her rol görebilir, yazma işlemleri aşağıda ayrıca kontrol edilir
  if (auth.error) return auth.error;
  const { user } = auth;
  const db = getDb();

  // ── GET: listele ──
  if (event.httpMethod === 'GET') {
    const q = event.queryStringParameters || {};
    const conditions = [];
    const args = [];
    if (q.space_id) { conditions.push('reservations.space_id = ?'); args.push(q.space_id); }
    if (q.status) { conditions.push('reservations.status = ?'); args.push(q.status); }
    if (q.from) { conditions.push('date >= ?'); args.push(q.from); }
    if (q.to) { conditions.push('date <= ?'); args.push(q.to); }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const result = await db.execute({
      sql: `
        SELECT reservations.*, spaces.name AS space_name, users.full_name AS created_by
        FROM reservations
        JOIN spaces ON spaces.id = reservations.space_id
        JOIN users ON users.id = reservations.user_id
        ${where}
        ORDER BY date, start_time
      `,
      args,
    });
    return json(200, result.rows);
  }

  // ── POST: oluştur (tekil veya tekrarlı) ──
  if (event.httpMethod === 'POST') {
    if (!['admin', 'yazar'].includes(user.role)) return json(403, { error: 'Bu işlem için yetkiniz yok' });

    let body;
    try {
      body = JSON.parse(event.body || '{}');
    } catch (err) {
      return json(400, { error: 'Geçersiz istek gövdesi' });
    }

    const { space_id, start_time, end_time, description, recurring, status } = body;
    if (!space_id || !start_time || !end_time) {
      return json(400, { error: 'space_id, start_time ve end_time gerekli' });
    }
    if (start_time >= end_time) {
      return json(400, { error: 'Bitiş saati başlangıç saatinden sonra olmalıdır' });
    }
    if (!(await ensureSpaceExists(db, space_id))) {
      return json(400, { error: 'Geçersiz alan seçildi' });
    }
    const allowedStatus = ['onayli', 'blok'];
    const reservationStatus = status && allowedStatus.includes(status) ? status : 'onayli';
    if (!(await canWriteToSpace(db, user, space_id))) {
      return json(403, { error: 'Bu alana rezervasyon girme yetkiniz yok' });
    }

    // Tekil rezervasyon
    if (!recurring) {
      const { date } = body;
      if (!date) return json(400, { error: 'Tekil rezervasyon için date gerekli' });
      if (await hasConflict(db, space_id, date, start_time, end_time)) {
        return json(409, { error: 'Bu alan seçilen tarih/saatte dolu' });
      }
      const result = await db.execute({
        sql: `INSERT INTO reservations (space_id, user_id, date, start_time, end_time, description, status)
              VALUES (?, ?, ?, ?, ?, ?, ?)`,
        args: [space_id, user.id, date, start_time, end_time, description || null, reservationStatus],
      });
      return json(201, { id: Number(result.lastInsertRowid), date, series_id: null, status: reservationStatus });
    }

    // Tekrarlı (haftalık) seri
    const { weekday, date_start, date_end } = body;
    if (weekday === undefined || !date_start || !date_end) {
      return json(400, { error: 'Tekrarlı rezervasyon için weekday, date_start ve date_end gerekli' });
    }

    const seriesId = crypto.randomUUID();
    const candidateDates = datesForWeekday(date_start, date_end, weekday);
    const created = [];
    const skipped = [];

    for (const date of candidateDates) {
      if (await hasConflict(db, space_id, date, start_time, end_time)) {
        skipped.push(date);
        continue;
      }
      const result = await db.execute({
        sql: `INSERT INTO reservations (space_id, user_id, date, start_time, end_time, description, series_id, status)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [space_id, user.id, date, start_time, end_time, description || null, seriesId, reservationStatus],
      });
      created.push({ id: Number(result.lastInsertRowid), date });
    }

    return json(201, { series_id: seriesId, created, skipped });
  }

  // ── PATCH: tek bir kaydı güncelle ──
  if (event.httpMethod === 'PATCH') {
    if (!['admin', 'yazar'].includes(user.role)) return json(403, { error: 'Bu işlem için yetkiniz yok' });
    const id = event.queryStringParameters && event.queryStringParameters.id;
    if (!id) return json(400, { error: 'id parametresi gerekli' });

    const existing = await db.execute({ sql: 'SELECT * FROM reservations WHERE id = ?', args: [id] });
    const record = existing.rows[0];
    if (!record) return json(404, { error: 'Rezervasyon bulunamadı' });
    if (!(await canWriteToSpace(db, user, record.space_id))) {
      return json(403, { error: 'Bu rezervasyonu düzenleme yetkiniz yok' });
    }

    let body;
    try {
      body = JSON.parse(event.body || '{}');
    } catch (err) {
      return json(400, { error: 'Geçersiz istek gövdesi' });
    }
    const date = body.date || record.date;
    const start_time = body.start_time || record.start_time;
    const end_time = body.end_time || record.end_time;
    const description = body.description !== undefined ? body.description : record.description;
    const status = body.status || record.status;
    if (!['onayli', 'iptal', 'blok'].includes(status)) {
      return json(400, { error: 'Geçerli bir status girilmelidir' });
    }

    if (status !== 'iptal' && await hasConflict(db, record.space_id, date, start_time, end_time, id)) {
      return json(409, { error: 'Bu alan seçilen tarih/saatte dolu' });
    }

    await db.execute({
      sql: 'UPDATE reservations SET date = ?, start_time = ?, end_time = ?, description = ?, status = ? WHERE id = ?',
      args: [date, start_time, end_time, description, status, id],
    });
    return json(200, { id: Number(id), date, start_time, end_time, description });
  }

  // ── DELETE: tek bir kaydı iptal et ──
  if (event.httpMethod === 'DELETE') {
    if (!['admin', 'yazar'].includes(user.role)) return json(403, { error: 'Bu işlem için yetkiniz yok' });
    const id = event.queryStringParameters && event.queryStringParameters.id;
    if (!id) return json(400, { error: 'id parametresi gerekli' });

    const existing = await db.execute({ sql: 'SELECT * FROM reservations WHERE id = ?', args: [id] });
    const record = existing.rows[0];
    if (!record) return json(404, { error: 'Rezervasyon bulunamadı' });
    if (!(await canWriteToSpace(db, user, record.space_id))) {
      return json(403, { error: 'Bu rezervasyonu iptal etme yetkiniz yok' });
    }

    await db.execute({ sql: "UPDATE reservations SET status = 'iptal' WHERE id = ?", args: [id] });
    return json(200, { id: Number(id), status: 'iptal' });
  }

  return json(405, { error: 'Desteklenmeyen metod' });
};

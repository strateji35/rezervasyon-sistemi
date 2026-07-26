// GET  /api/spaces                 -> tüm alanları listeler (herkes, giriş yapmış olmalı)
// POST /api/spaces                  -> yeni alan ekler (sadece admin)  body: { name, type, unit_id, capacity }

const { getDb } = require('./_lib/db');
const { requireRole, json } = require('./_lib/auth');

const SPACE_TYPES = ['konferans', 'sinif', 'lab', 'toplanti'];

exports.handler = async (event) => {
  const db = getDb();

  if (event.httpMethod === 'GET') {
    const auth = requireRole(event);
    if (auth.error) return auth.error;

    const result = await db.execute(`
      SELECT spaces.id, spaces.name, spaces.type, spaces.unit_id, spaces.capacity, spaces.equipment, spaces.notes,
             units.name AS unit_name, units.type AS unit_type
      FROM spaces
      JOIN units ON units.id = spaces.unit_id
      ORDER BY units.type, units.name, spaces.name
    `);
    return json(200, result.rows);
  }

  if (event.httpMethod === 'POST') {
    const auth = requireRole(event, ['admin']);
    if (auth.error) return auth.error;

    let name, type, unit_id, capacity, equipment, notes;
    try {
      ({ name, type, unit_id, capacity, equipment, notes } = JSON.parse(event.body || '{}'));
    } catch (err) {
      return json(400, { error: 'Geçersiz istek gövdesi' });
    }
    if (!name || !SPACE_TYPES.includes(type) || !unit_id) {
      return json(400, { error: 'Geçerli bir isim, tip ve birim (unit_id) girilmeli' });
    }

    const result = await db.execute({
      sql: 'INSERT INTO spaces (name, type, unit_id, capacity, equipment, notes) VALUES (?, ?, ?, ?, ?, ?)',
      args: [name, type, unit_id, capacity || null, equipment || null, notes || null],
    });
    return json(201, { id: Number(result.lastInsertRowid), name, type, unit_id, capacity, equipment, notes });
  }

  if (event.httpMethod === 'PATCH') {
    const auth = requireRole(event, ['admin']);
    if (auth.error) return auth.error;

    const id = event.queryStringParameters && event.queryStringParameters.id;
    if (!id) return json(400, { error: 'Güncellenecek alanın id parametresi gerekli' });

    let name, type, unit_id, capacity, equipment, notes;
    try {
      ({ name, type, unit_id, capacity, equipment, notes } = JSON.parse(event.body || '{}'));
    } catch (err) {
      return json(400, { error: 'Geçersiz istek gövdesi' });
    }
    if (!name || !SPACE_TYPES.includes(type) || !unit_id) {
      return json(400, { error: 'Geçerli bir isim, tip ve birim (unit_id) girilmeli' });
    }

    await db.execute({
      sql: 'UPDATE spaces SET name = ?, type = ?, unit_id = ?, capacity = ?, equipment = ?, notes = ? WHERE id = ?',
      args: [name, type, unit_id, capacity || null, equipment || null, notes || null, id],
    });
    return json(200, { id: Number(id), name, type, unit_id, capacity, equipment, notes });
  }

  if (event.httpMethod === 'DELETE') {
    const id = event.queryStringParameters && event.queryStringParameters.id;
    if (!id) return json(400, { error: 'Silinecek alanın id parametresi gerekli' });

    await db.execute({ sql: 'DELETE FROM spaces WHERE id = ?', args: [id] });
    return json(200, { deleted: Number(id) });
  }

  return json(405, { error: 'Desteklenmeyen metod' });
};

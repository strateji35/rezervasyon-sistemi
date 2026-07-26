// GET  /api/units          -> tüm birimleri listeler (herkes, giriş yapmış olmalı)
// POST /api/units           -> yeni birim ekler (sadece admin)  body: { name, type }

const { getDb } = require('./_lib/db');
const { requireRole, json } = require('./_lib/auth');

exports.handler = async (event) => {
  const db = getDb();

  if (event.httpMethod === 'GET') {
    const auth = requireRole(event); // sadece giriş yapmış olmak yeterli
    if (auth.error) return auth.error;

    const result = await db.execute('SELECT * FROM units ORDER BY type, name');
    return json(200, result.rows);
  }

  if (event.httpMethod === 'POST') {
    const auth = requireRole(event, ['admin']);
    if (auth.error) return auth.error;

    let name, type;
    try {
      ({ name, type } = JSON.parse(event.body || '{}'));
    } catch (err) {
      return json(400, { error: 'Geçersiz istek gövdesi' });
    }
    if (!name || !['dekanlik', 'bolum'].includes(type)) {
      return json(400, { error: 'Geçerli bir isim ve tip (dekanlik/bolum) girilmeli' });
    }

    const result = await db.execute({
      sql: 'INSERT INTO units (name, type) VALUES (?, ?)',
      args: [name, type],
    });
    return json(201, { id: Number(result.lastInsertRowid), name, type });
  }

  if (event.httpMethod === 'PATCH') {
    const auth = requireRole(event, ['admin']);
    if (auth.error) return auth.error;

    const id = event.queryStringParameters && event.queryStringParameters.id;
    if (!id) return json(400, { error: 'Güncellenecek birimin id parametresi gerekli' });

    let name, type;
    try {
      ({ name, type } = JSON.parse(event.body || '{}'));
    } catch (err) {
      return json(400, { error: 'Geçersiz istek gövdesi' });
    }
    if (!name || !['dekanlik', 'bolum'].includes(type)) {
      return json(400, { error: 'Geçerli bir isim ve tip (dekanlik/bolum) girilmeli' });
    }

    await db.execute({ sql: 'UPDATE units SET name = ?, type = ? WHERE id = ?', args: [name, type, id] });
    return json(200, { id: Number(id), name, type });
  }

  if (event.httpMethod === 'DELETE') {
    const id = event.queryStringParameters && event.queryStringParameters.id;
    if (!id) return json(400, { error: 'Silinecek birimin id parametresi gerekli' });

    await db.execute({ sql: 'DELETE FROM units WHERE id = ?', args: [id] });
    return json(200, { deleted: Number(id) });
  }

  return json(405, { error: 'Desteklenmeyen metod' });
};

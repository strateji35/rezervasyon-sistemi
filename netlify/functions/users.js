// Sadece admin kullanabilir.
// GET    /api/users          -> tüm kullanıcıları ve (varsa) atandığı birimi listeler
// POST   /api/users           -> yeni kullanıcı oluşturur
//         body: { full_name, username, password, role: 'admin'|'yazar'|'okuyucu', unit_id? }
//         unit_id yalnızca role='yazar' iken anlamlıdır (o birimin tek sorumlusu olur)
// DELETE /api/users?id=..     -> kullanıcıyı siler

const { getDb } = require('./_lib/db');
const { requireRole, hashPassword, json } = require('./_lib/auth');

exports.handler = async (event) => {
  const auth = requireRole(event, ['admin']);
  if (auth.error) return auth.error;

  const db = getDb();

  if (event.httpMethod === 'GET') {
    const result = await db.execute(`
      SELECT users.id, users.full_name, users.username, users.role,
             units.id AS unit_id, units.name AS unit_name
      FROM users
      LEFT JOIN unit_assignments ON unit_assignments.user_id = users.id
      LEFT JOIN units ON units.id = unit_assignments.unit_id
      ORDER BY users.role, users.full_name
    `);
    return json(200, result.rows);
  }

  if (event.httpMethod === 'POST') {
    let full_name, username, password, role, unit_id;
    try {
      ({ full_name, username, password, role, unit_id } = JSON.parse(event.body || '{}'));
    } catch (err) {
      return json(400, { error: 'Geçersiz istek gövdesi' });
    }

    if (!full_name || !username || !password || !['admin', 'yazar', 'okuyucu'].includes(role)) {
      return json(400, { error: 'Ad, kullanıcı adı, şifre ve geçerli bir rol girilmeli' });
    }
    if (role === 'yazar' && !unit_id) {
      return json(400, { error: 'Yazma yetkili bir kullanıcı için birim (unit_id) seçilmeli' });
    }

    const password_hash = await hashPassword(password);

    let userId;
    try {
      const result = await db.execute({
        sql: 'INSERT INTO users (full_name, username, password_hash, role) VALUES (?, ?, ?, ?)',
        args: [full_name, username, password_hash, role],
      });
      userId = Number(result.lastInsertRowid);
    } catch (err) {
      return json(409, { error: 'Bu kullanıcı adı zaten kullanılıyor' });
    }

    if (role === 'yazar') {
      try {
        await db.execute({
          sql: 'INSERT INTO unit_assignments (user_id, unit_id) VALUES (?, ?)',
          args: [userId, unit_id],
        });
      } catch (err) {
        return json(409, { error: 'Bu birime zaten bir yazma yetkilisi atanmış' });
      }
    }

    return json(201, { id: userId, full_name, username, role, unit_id: role === 'yazar' ? unit_id : null });
  }

  if (event.httpMethod === 'PATCH') {
    const auth = requireRole(event, ['admin']);
    if (auth.error) return auth.error;

    const id = event.queryStringParameters && event.queryStringParameters.id;
    if (!id) return json(400, { error: 'Güncellenecek kullanıcının id parametresi gerekli' });

    let full_name, username, password, role, unit_id;
    try {
      ({ full_name, username, password, role, unit_id } = JSON.parse(event.body || '{}'));
    } catch (err) {
      return json(400, { error: 'Geçersiz istek gövdesi' });
    }

    if (!full_name || !username || !['admin', 'yazar', 'okuyucu'].includes(role)) {
      return json(400, { error: 'Ad, kullanıcı adı ve geçerli bir rol girilmelidir' });
    }
    if (role === 'yazar' && !unit_id) {
      return json(400, { error: 'Yazma yetkili bir kullanıcı için birim (unit_id) seçilmeli' });
    }

    try {
      const args = [full_name, username, role];
      let sql = 'UPDATE users SET full_name = ?, username = ?, role = ?';
      if (password) {
        sql += ', password_hash = ?';
        args.push(await hashPassword(password));
      }
      sql += ' WHERE id = ?';
      args.push(id);

      await db.execute({ sql, args });
    } catch (err) {
      if (err.message && err.message.includes('UNIQUE')) {
        return json(409, { error: 'Bu kullanıcı adı zaten kullanılıyor' });
      }
      throw err;
    }

    await db.execute({ sql: 'DELETE FROM unit_assignments WHERE user_id = ?', args: [id] });
    if (role === 'yazar') {
      try {
        await db.execute({ sql: 'INSERT INTO unit_assignments (user_id, unit_id) VALUES (?, ?)', args: [id, unit_id] });
      } catch (err) {
        return json(409, { error: 'Bu birime zaten bir yazma yetkilisi atanmış' });
      }
    }

    return json(200, { id: Number(id), full_name, username, role, unit_id: role === 'yazar' ? unit_id : null });
  }

  if (event.httpMethod === 'DELETE') {
    const id = event.queryStringParameters && event.queryStringParameters.id;
    if (!id) return json(400, { error: 'Silinecek kullanıcının id parametresi gerekli' });

    await db.execute({ sql: 'DELETE FROM reservations WHERE user_id = ?', args: [id] });
    await db.execute({ sql: 'DELETE FROM users WHERE id = ?', args: [id] });
    return json(200, { deleted: Number(id) });
  }

  return json(405, { error: 'Desteklenmeyen metod' });
};

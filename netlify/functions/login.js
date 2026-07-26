// POST /api/login  { username, password }
// Başarılıysa { token, user } döner.

const { getDb } = require('./_lib/db');
const { verifyPassword, createToken, json } = require('./_lib/auth');

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return json(405, { error: 'Yalnızca POST desteklenir' });
  }

  let username, password;
  try {
    ({ username, password } = JSON.parse(event.body || '{}'));
  } catch (err) {
    return json(400, { error: 'Geçersiz istek gövdesi' });
  }

  if (!username || !password) {
    return json(400, { error: 'Kullanıcı adı ve şifre gerekli' });
  }

  const db = getDb();
  const result = await db.execute({
    sql: 'SELECT * FROM users WHERE username = ?',
    args: [username],
  });

  const user = result.rows[0];
  if (!user) {
    return json(401, { error: 'Kullanıcı adı veya şifre hatalı' });
  }

  const ok = await verifyPassword(password, user.password_hash);
  if (!ok) {
    return json(401, { error: 'Kullanıcı adı veya şifre hatalı' });
  }

  const token = createToken(user);
  return json(200, {
    token,
    user: {
      id: user.id,
      full_name: user.full_name,
      username: user.username,
      role: user.role,
    },
  });
};

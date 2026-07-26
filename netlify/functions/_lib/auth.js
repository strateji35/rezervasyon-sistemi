// Şifre hashleme + JWT oturum token'ı oluşturma/doğrulama + rol kontrolü yardımcıları.
// Not: Bu bir iskelet/skeleton implementasyondur - üretime almadan önce
// JWT_SECRET'ın güçlü ve gizli olduğundan emin olun.

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET;
const TOKEN_TTL = '12h';

async function hashPassword(plain) {
  return bcrypt.hash(plain, 10);
}

async function verifyPassword(plain, hash) {
  return bcrypt.compare(plain, hash);
}

function createToken(user) {
  // Token içine sadece gerekli/az bilgi koyuyoruz.
  return jwt.sign(
    { id: user.id, username: user.username, role: user.role, full_name: user.full_name },
    JWT_SECRET,
    { expiresIn: TOKEN_TTL }
  );
}

// Gelen isteğin "Authorization: Bearer <token>" başlığından kullanıcıyı çözer.
// Geçersiz/eksikse null döner.
function getUserFromEvent(event) {
  const header = event.headers.authorization || event.headers.Authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7);
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (err) {
    return null;
  }
}

// Basit standart cevap üreticiler
function json(statusCode, body) {
  return {
    statusCode,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
}

function unauthorized(message = 'Giriş yapmanız gerekiyor') {
  return json(401, { error: message });
}

function forbidden(message = 'Bu işlem için yetkiniz yok') {
  return json(403, { error: message });
}

// event içinden kullanıcıyı çözer, yoksa 401 döner; rol listesi verilirse rol kontrolü de yapar.
// Kullanım: const auth = requireRole(event, ['admin', 'yazar']); if (auth.error) return auth.error;
function requireRole(event, roles = null) {
  const user = getUserFromEvent(event);
  if (!user) return { error: unauthorized() };
  if (roles && !roles.includes(user.role)) return { error: forbidden() };
  return { user };
}

module.exports = {
  hashPassword,
  verifyPassword,
  createToken,
  getUserFromEvent,
  requireRole,
  json,
  unauthorized,
  forbidden,
};

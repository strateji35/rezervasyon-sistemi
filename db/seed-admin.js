// İlk yönetici (admin) kullanıcısını oluşturmak için tek seferlik betik.
// Kullanım:
//   1) .env dosyasını doldurun (TURSO_DATABASE_URL, TURSO_AUTH_TOKEN)
//   2) node -r dotenv/config db/seed-admin.js "Ad Soyad" "kullanici_adi" "sifre"

require('dotenv').config();
const { createClient } = require('@libsql/client');
const bcrypt = require('bcryptjs');

async function main() {
  const [full_name, username, password] = process.argv.slice(2);
  if (!full_name || !username || !password) {
    console.error('Kullanım: node db/seed-admin.js "Ad Soyad" "kullanici_adi" "sifre"');
    process.exit(1);
  }

  const db = createClient({
    url: process.env.TURSO_DATABASE_URL,
    authToken: process.env.TURSO_AUTH_TOKEN,
  });

  const password_hash = await bcrypt.hash(password, 10);
  const existing = await db.execute({
    sql: 'SELECT id FROM users WHERE username = ?',
    args: [username],
  });

  if (existing.rows[0]) {
    await db.execute({
      sql: 'UPDATE users SET full_name = ?, password_hash = ?, role = ? WHERE username = ?',
      args: [full_name, password_hash, 'admin', username],
    });
    console.log(`Yönetici kullanıcı güncellendi: ${username}`);
  } else {
    await db.execute({
      sql: 'INSERT INTO users (full_name, username, password_hash, role) VALUES (?, ?, ?, ?)',
      args: [full_name, username, password_hash, 'admin'],
    });
    console.log(`Yönetici kullanıcı oluşturuldu: ${username}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

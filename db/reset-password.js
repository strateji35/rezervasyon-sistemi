require('dotenv').config();
const { createClient } = require('@libsql/client');
const bcrypt = require('bcryptjs');

async function main() {
	const [username, newPassword] = process.argv.slice(2);
	if (!username || !newPassword) {
		console.error('Kullanım: node db/reset-password.js "kullanici_adi" "yeni_sifre"');
		process.exit(1);
	}

	const db = createClient({
		url: process.env.TURSO_DATABASE_URL,
		authToken: process.env.TURSO_AUTH_TOKEN,
	});

	const password_hash = await bcrypt.hash(newPassword, 10);

	const res = await db.execute({
		sql: 'UPDATE users SET password_hash = ? WHERE username = ?',
		args: [password_hash, username],
	});

	// `@libsql/client` returns `rowsAffected` for updates. Use that to determine success.
	if (res && typeof res.rowsAffected === 'number' && res.rowsAffected > 0) {
		console.log(`Şifre başarılı şekilde sıfırlandı: ${username}`);
	} else {
		console.log(`Kullanıcı bulunamadı veya değişiklik yapılmadı: ${username}`);
	}
}

main().catch((err) => {
	console.error(err);
	process.exit(1);
});

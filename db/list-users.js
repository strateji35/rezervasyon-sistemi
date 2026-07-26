require('dotenv').config();
const { createClient } = require('@libsql/client');

async function main() {
  const db = createClient({
    url: process.env.TURSO_DATABASE_URL,
    authToken: process.env.TURSO_AUTH_TOKEN,
  });

  const res = await db.execute({ sql: 'SELECT id, full_name, username, role, password_hash FROM users', args: [] });
  if (!res || !res.rows) {
    console.log('No users returned');
    return;
  }

  console.log('Users:');
  for (const row of res.rows) {
    console.log(JSON.stringify(row));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

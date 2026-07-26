require('dotenv').config();
const { createClient } = require('@libsql/client');
const bcrypt = require('bcryptjs');

const db = createClient({
  url: process.env.TURSO_DATABASE_URL,
  authToken: process.env.TURSO_AUTH_TOKEN,
});

const units = [
  { name: 'Dekanlık', type: 'dekanlik' },
  { name: 'Bilgisayar Mühendisliği Bölüm Başkanlığı', type: 'bolum' },
  { name: 'Elektrik-Elektronik Mühendisliği Bölüm Başkanlığı', type: 'bolum' },
];

const spaces = [
  { name: 'Konferans Salonu A', type: 'konferans', unitName: 'Dekanlık', capacity: 200 },
  { name: 'Bilgisayar Lab 1', type: 'lab', unitName: 'Bilgisayar Mühendisliği Bölüm Başkanlığı', capacity: 40 },
  { name: 'Bilgisayar Lab 2', type: 'lab', unitName: 'Bilgisayar Mühendisliği Bölüm Başkanlığı', capacity: 30 },
  { name: 'Derslik 101', type: 'sinif', unitName: 'Bilgisayar Mühendisliği Bölüm Başkanlığı', capacity: 80 },
  { name: 'Derslik 202', type: 'sinif', unitName: 'Elektrik-Elektronik Mühendisliği Bölüm Başkanlığı', capacity: 60 },
  { name: 'Toplantı Odası 1', type: 'toplanti', unitName: 'Dekanlık', capacity: 20 },
  { name: 'Toplantı Odası 2', type: 'toplanti', unitName: 'Elektrik-Elektronik Mühendisliği Bölüm Başkanlığı', capacity: 16 },
];

const users = [
  { full_name: 'Dekanlık', username: 'Dekanlık', role: 'admin', password: 'muh1969' },
  { full_name: 'Yazar Murat', username: 'yazar1', role: 'yazar', password: 'yazar123' },
  { full_name: 'Okuyucu Ayşe', username: 'okuyucu1', role: 'okuyucu', password: 'okuyucu123' },
];

const reservations = [
  { spaceName: 'Konferans Salonu A', date: '2026-08-01', start_time: '09:00', end_time: '11:00', description: 'Açılış Toplantısı', username: 'Dekanlık' },
  { spaceName: 'Bilgisayar Lab 1', date: '2026-08-01', start_time: '13:00', end_time: '15:00', description: 'Veritabanı Lab', username: 'yazar1' },
  { spaceName: 'Bilgisayar Lab 2', date: '2026-08-02', start_time: '10:00', end_time: '12:00', description: 'Algoritmalar', username: 'yazar1' },
  { spaceName: 'Derslik 101', date: '2026-08-03', start_time: '14:00', end_time: '16:00', description: 'Matematik Dersi', username: 'yazar1' },
  { spaceName: 'Derslik 202', date: '2026-08-04', start_time: '08:30', end_time: '10:00', description: 'Fizik Dersi', username: 'yazar1' },
  { spaceName: 'Toplantı Odası 1', date: '2026-08-05', start_time: '11:00', end_time: '12:00', description: 'Komite Toplantısı', username: 'Dekanlık' },
  { spaceName: 'Toplantı Odası 2', date: '2026-08-06', start_time: '15:00', end_time: '16:30', description: 'Projeler', username: 'yazar1' },
  { spaceName: 'Bilgisayar Lab 1', date: '2026-08-07', start_time: '09:00', end_time: '11:00', description: 'Yazılım Geliştirme', username: 'yazar1' },
  { spaceName: 'Derslik 101', date: '2026-08-08', start_time: '10:00', end_time: '12:00', description: 'İletişim Dersi', username: 'okuyucu1' },
  { spaceName: 'Konferans Salonu A', date: '2026-08-09', start_time: '13:00', end_time: '15:00', description: 'Panel', username: 'Dekanlık' },
  { spaceName: 'Bilgisayar Lab 2', date: '2026-08-10', start_time: '14:00', end_time: '16:00', description: 'Sistem Tasarımı', username: 'yazar1' },
  { spaceName: 'Toplantı Odası 1', date: '2026-08-10', start_time: '09:00', end_time: '10:30', description: 'Ekip Toplantısı', username: 'yazar1' },
  { spaceName: 'Derslik 202', date: '2026-08-11', start_time: '11:00', end_time: '12:30', description: 'Elektrik Dersi', username: 'yazar1' },
  { spaceName: 'Toplantı Odası 2', date: '2026-08-11', start_time: '14:00', end_time: '15:00', description: 'Proje Sunumu', username: 'Dekanlık' },
];

async function insertAll() {
  const force = process.argv.includes('--force') || process.argv.includes('-f');
  const existingUnits = await db.execute({ sql: 'SELECT id, name FROM units', args: [] });
  const unitMap = new Map(existingUnits.rows.map((row) => [row.name, row.id]));

  for (const unit of units) {
    if (!unitMap.has(unit.name)) {
      const res = await db.execute({ sql: 'INSERT INTO units (name, type) VALUES (?, ?)', args: [unit.name, unit.type] });
      unitMap.set(unit.name, Number(res.lastInsertRowid));
    }
  }

  const existingUsers = await db.execute({ sql: 'SELECT id, username FROM users', args: [] });
  const userMap = new Map(existingUsers.rows.map((row) => [row.username, row.id]));

  for (const user of users) {
    if (!userMap.has(user.username)) {
      const hash = await bcrypt.hash(user.password, 10);
      const res = await db.execute({
        sql: 'INSERT INTO users (full_name, username, password_hash, role) VALUES (?, ?, ?, ?)',
        args: [user.full_name, user.username, hash, user.role],
      });
      userMap.set(user.username, Number(res.lastInsertRowid));
    }
  }

  const existingSpaces = await db.execute({ sql: 'SELECT id, name FROM spaces', args: [] });
  const spaceMap = new Map(existingSpaces.rows.map((row) => [row.name, row.id]));

  for (const space of spaces) {
    if (!spaceMap.has(space.name)) {
      const unitId = unitMap.get(space.unitName);
      if (!unitId) throw new Error(`Unit bulunamadı: ${space.unitName}`);
      const res = await db.execute({
        sql: 'INSERT INTO spaces (name, type, unit_id, capacity) VALUES (?, ?, ?, ?)',
        args: [space.name, space.type, unitId, space.capacity],
      });
      spaceMap.set(space.name, Number(res.lastInsertRowid));
    }
  }

  const existingReservations = await db.execute({ sql: 'SELECT id FROM reservations', args: [] });
  if (existingReservations.rows.length > 0) {
    if (!force) {
      console.log(`Rezervasyonlar zaten var (${existingReservations.rows.length}). ` +
        'Yeniden eklemek için `node -r dotenv/config db/seed-random-data.js --force` çalıştırın.');
      return;
    }
    await db.execute({ sql: 'DELETE FROM reservations', args: [] });
    console.log('Mevcut rezervasyonlar silindi.');
  }

  for (const reservation of reservations) {
    const spaceId = spaceMap.get(reservation.spaceName);
    const userId = userMap.get(reservation.username);
    if (!spaceId || !userId) {
      throw new Error(`Space veya user bulunamadı: ${reservation.spaceName}, ${reservation.username}`);
    }
    await db.execute({
      sql: 'INSERT INTO reservations (space_id, user_id, date, start_time, end_time, description) VALUES (?, ?, ?, ?, ?, ?)',
      args: [spaceId, userId, reservation.date, reservation.start_time, reservation.end_time, reservation.description],
    });
  }
  console.log('Rastgele test verisi başarıyla eklendi.');
}

insertAll().catch((err) => {
  console.error(err);
  process.exit(1);
});

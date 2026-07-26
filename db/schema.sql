-- Eğitim Alanları Rezervasyon Sistemi - Veritabanı Şeması
-- Turso (libSQL) / SQLite uyumlu

CREATE TABLE IF NOT EXISTS units (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,                 -- örn: "Bilgisayar Mühendisliği Bölüm Başkanlığı"
  type TEXT NOT NULL CHECK(type IN ('dekanlik', 'bolum'))
);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('admin', 'yazar', 'okuyucu')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Bir yazma yetkilisi (yazar) hangi birime atanmış: 1 birim = 1 sorumlu (unique)
CREATE TABLE IF NOT EXISTS unit_assignments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  unit_id INTEGER NOT NULL UNIQUE REFERENCES units(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS spaces (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,                 -- örn: "Bilgisayar Lab 1", "Konferans Salonu"
  type TEXT NOT NULL CHECK(type IN ('konferans', 'sinif', 'lab', 'toplanti')),
  unit_id INTEGER NOT NULL REFERENCES units(id) ON DELETE CASCADE,
  capacity INTEGER,
  equipment TEXT,
  notes TEXT
);

CREATE TABLE IF NOT EXISTS reservations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  space_id INTEGER NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id),
  date TEXT NOT NULL,                 -- YYYY-MM-DD
  start_time TEXT NOT NULL,           -- HH:MM
  end_time TEXT NOT NULL,             -- HH:MM
  description TEXT,
  status TEXT NOT NULL DEFAULT 'onayli' CHECK(status IN ('onayli', 'iptal', 'blok')),
  series_id TEXT,                     -- tekrarlı (haftalık) seri kayıtlarını birbirine bağlar, tekil ise NULL
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_reservations_space_date ON reservations(space_id, date);
CREATE INDEX IF NOT EXISTS idx_reservations_series ON reservations(series_id);
CREATE INDEX IF NOT EXISTS idx_spaces_unit ON spaces(unit_id);

-- ── Örnek başlangıç verisi (isteğe bağlı, admin panelinden de girilebilir) ──
-- INSERT INTO units (name, type) VALUES ('Dekanlık', 'dekanlik');
-- INSERT INTO units (name, type) VALUES ('Bilgisayar Mühendisliği Bölüm Başkanlığı', 'bolum');

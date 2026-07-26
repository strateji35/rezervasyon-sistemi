# Eğitim Alanları Rezervasyon Sistemi

Fakülte eğitim alanlarının (konferans salonu, sınıf, laboratuvar, toplantı salonu)
tarih/saat bazında rezervasyonunu yöneten web uygulaması.

## Mimari
```
[Tarayıcı: HTML/CSS/JS]  →  [Netlify Functions: Node.js]  →  [Turso: SQLite uyumlu bulut veritabanı]
```

- **Roller:** admin (1), yazar / yazma yetkili (3, her biri tek bir birime atanır), okuyucu (12, fakülte genelini salt-okunur görür)
- **Birimler:** Dekanlık (Konferans Salonu) + 12 Bölüm Başkanlığı (Sınıf/Lab/Toplantı Salonu)
- **Tekrarlı rezervasyon:** haftalık, belirli bir tarih aralığında; her hafta ayrı bir kayıt olarak tutulur ve aynı `series_id` ile ilişkilendirilir — böylece tek bir hafta ayrıca iptal/düzenlenebilir.

## Kurulum

### 1) Bağımlılıkları yükle
```bash
npm install
```

### 2) Turso veritabanı oluştur
1. https://turso.tech adresinden ücretsiz hesap açın.
2. Turso CLI ile (veya web panelinden) yeni bir veritabanı oluşturun.
3. Veritabanı URL'sini ve auth token'ını alın.
4. `db/schema.sql` içindeki tabloları bu veritabanında çalıştırın (Turso CLI: `turso db shell <db-adi> < db/schema.sql`).

### 3) Ortam değişkenlerini ayarla
`.env.example` dosyasını `.env` olarak kopyalayıp kendi bilgilerinizi girin:
```bash
cp .env.example .env
```
- `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` → Turso panelinden
- `JWT_SECRET` → rastgele, uzun bir metin (örn. bir şifre üretici ile oluşturun)

### 4) İlk yönetici kullanıcıyı oluştur
```bash
node -r dotenv/config db/seed-admin.js "Ad Soyad" "kullanici_adi" "sifre"
```

### 5) Veritabanı şemasını kontrol et / tamamla
```bash
npm run db:ensure
```

### 6) Yerelde çalıştır (test için)
```bash
npm run dev
```
Bu, `netlify dev` komutunu çalıştırır; hem statik dosyaları hem de `netlify/functions`
altındaki API fonksiyonlarını yerel olarak ayağa kaldırır (Netlify CLI kurulu olmalı: `npm i -g netlify-cli`
veya `devDependencies` üzerinden `npx netlify dev`).

### 6) Netlify'a yayınla (manuel / drag & drop)
1. Netlify hesabınıza girin, "Add new site" → "Deploy manually" seçin.
2. Proje klasörünüzü (bu klasörün tamamını) Netlify'ın verdiği alana sürükleyip bırakın.
3. Netlify Dashboard → Site settings → **Environment variables** kısmından
   `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `JWT_SECRET` değerlerini girin
   (bunlar `.env` dosyasından deploy'a otomatik gitmez, panelden elle girilmesi gerekir).
4. Değişiklik yaptığınızda klasörü tekrar sürükleyip bırakarak güncelleyin.

## Klasör Yapısı
```
rezervasyon-sistemi/
├── db/
│   ├── schema.sql        ← veritabanı tabloları
│   └── seed-admin.js      ← ilk yönetici kullanıcıyı oluşturan betik
├── netlify/functions/
│   ├── _lib/
│   │   ├── db.js          ← Turso bağlantısı
│   │   └── auth.js        ← şifre/JWT/yetki kontrolü yardımcıları
│   ├── login.js
│   ├── units.js           ← Dekanlık/Bölüm birimleri
│   ├── spaces.js          ← Konferans/Sınıf/Lab/Toplantı alanları
│   ├── users.js           ← kullanıcı yönetimi (yalnızca admin)
│   └── reservations.js    ← rezervasyon oluşturma/listeleme/iptal (tekil + tekrarlı seri)
├── public/
│   ├── index.html          ← giriş sayfası
│   ├── dashboard.html       ← rezervasyon listesi + yeni rezervasyon formu
│   ├── admin.html           ← birim/alan/kullanıcı yönetimi (yalnızca admin)
│   ├── css/style.css
│   └── js/
│       ├── api.js           ← ortak fetch/oturum yardımcıları
│       ├── login.js
│       ├── dashboard.js
│       └── admin.js
├── netlify.toml
├── package.json
└── .env.example
```

## Sonraki Adımlar (bu bir iskelettir)
- Şifre sıfırlama akışı eklenmedi.
- Takvim görünümü şu an tablo/liste şeklinde; istenirse haftalık/aylık grid görünümüne çevrilebilir.
- E-posta bildirimleri (rezervasyon oluşturulduğunda ilgili kişiye bilgi) eklenmedi.
- Girişler backend'de doğrulanıyor ama ek olarak rate-limiting/brute-force koruması eklenmedi.

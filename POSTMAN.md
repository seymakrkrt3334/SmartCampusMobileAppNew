# Postman ile API testi

Arkadaşınıza şu dosyaları verin (veya zip’leyin):

| Dosya | Açıklama |
|-------|----------|
| `postman/Smart-Campus.postman_collection.json` | İstekler hazır — Postman → Import |
| `postman/Smart-Campus.postman_environment.json` | `baseUrl` ve `token` değişkenleri |
| `DEMO-HESAPLAR.md` | Demo e-posta / şifreler |
| `backend/` klasörü (veya tüm repo) | API’yi çalıştırmak için |

## Arkadaşın yapması gerekenler

### 1) Backend’i çalıştır

```bash
cd backend
npm install
# .env: DATABASE_URL, JWT_SECRET, PORT=3001 (örnek: .env.example kopyala)
npm run db:generate
npm run db:push
npm run db:seed
npm run restart
```

Tarayıcıda açılsın: `http://localhost:3001/` → `"Smart Campus API is running."`

### 2) Postman import

1. Postman → **Import** → `Smart-Campus.postman_collection.json` + `Smart-Campus.postman_environment.json`
2. Sağ üstten environment: **Smart Campus Local** seçin
3. Environment’te `baseUrl` = `http://localhost:3001` (sizin PC’ye bağlanacaksa IP yazın, örn. `http://192.168.1.36:3001`)

### 3) Login → token

1. **Auth → Login (Öğrenci)** isteğini gönder
2. Collection, cevaptaki `token` değerini otomatik `{{token}}` değişkenine yazar
3. **Auth → Me** veya **Campus → Bildirimler** gibi istekler Bearer ile çalışır

Personel girişi: **Login (Öğretim, staffMode)** — body’de `"staffMode": true` var.

### 4) Validation testi (isteğe bağlı)

**Validation → Login — boş şifre** → `400` ve Türkçe hata mesajı beklenir.

## Aynı Wi‑Fi / sizin PC’deki API

- Backend `0.0.0.0` dinliyor; arkadaş `baseUrl` = `http://SIZIN_IP:3001` yapmalı
- Windows’ta güvenlik duvarında **3001** portuna izin verin
- Kütüphane Wi‑Fi (eduroam) cihazlar arası bağlantıyı keser → aynı **mobil hotspot** kullanın

## Demo hesaplar (hızlı)

| Rol | E-posta | Şifre |
|-----|---------|--------|
| Öğrenci | student@smartcampus.local | Stu!DemoMain9 |
| Öğretim | faculty@smartcampus.local | Fac!DemoMain9 |
| Admin | admin@smartcampus.local | Adm!HKU2026x1 |

Tam liste: `backend/demo-accounts.csv` (varsa `npm run export-accounts` ile üretin).

## Sorun giderme

| Belirti | Çözüm |
|---------|--------|
| Connection refused | Backend çalışmıyor → `npm run restart` |
| 401 token | Önce Login; environment seçili mi? |
| 403 Forbidden | Yanlış rol (öğrenci token ile admin endpoint) |
| Form çok hızlı | `.env` içine `DISABLE_ANTIBOT=1` |

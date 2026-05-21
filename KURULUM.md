# Smart Campus — Hızlı Kurulum (son sürüm)

Proje klasörü: `campus-app2-main` (içteki klasör, `.git` burada).

## Gereksinimler

- Node.js 18+
- npm
- Telefon + Expo Go (fiziksel cihaz için)
- **PostgreSQL gerekmez** — varsayılan SQLite (`backend/prisma/dev.db`)

---

## 1) Backend (1. terminal)

```bash
cd "c:/Users/seyma/Downloads/campus-app2-main/campus-app2-main/backend"
npm install
npm run setup
npm start
```

`npm run setup` → veritabanı şeması + demo veriler (1000 öğrenci, ~130 akademisyen).

Başarılı mesaj: `Server is running on port 3001`

Tarayıcı test: http://localhost:3001/

---

## 2) Mobil (2. terminal)

### IP adresinizi bulun

```bash
ipconfig
```

**Kablosuz LAN** altındaki IPv4 (örnek: `192.168.107.13`).

### `.env` dosyası

`mobile/.env` (yoksa `mobile/.env.example` kopyalayın):

```env
EXPO_PUBLIC_API_URL=http://192.168.107.13:3001
```

> Port **3001** olmalı (`backend/.env` içindeki `PORT` ile aynı).

```bash
cd "c:/Users/seyma/Downloads/campus-app2-main/campus-app2-main/mobile"
npm install
npm start -c
```

Telefonda Expo Go ile QR okutun. Telefon ve PC **aynı Wi‑Fi**’de olmalı.

Telefon tarayıcısı test: `http://192.168.107.13:3001/`

---

## 3) Demo giriş hesapları

| Rol | Giriş | Şifre |
|-----|--------|--------|
| Öğrenci | `student@smartcampus.local` | `Student123!` |
| Öğrenci (toplu) | `ogr0001@bulk.hku.local` veya `HKU-000001` | `Stu0001!HKU` |
| Akademisyen | `faculty@smartcampus.local` | `Faculty123!` |
| Akademisyen (toplu) | `fac0001@fac.hku.local` … `fac0130@fac.hku.local` | `Faculty123!` |
| Yönetim | `admin@smartcampus.local` | `Admin123!` |

Tüm liste CSV: `backend` klasöründe `npm run export-accounts` → `demo-accounts.csv`

Detay: [DEMO-HESAPLAR.md](DEMO-HESAPLAR.md)

---

## 4) Özellik özeti (son hali)

- **Duyurular:** Hoca sınıf/öğrenci seçerek hedefli duyuru yapar.
- **Etkinlikler:** Tüm okul görür.
- **Telafi & Etkinlik:** Boş sınıf bul → duyuru/etkinlik yayınla.
- **AI sohbet balonu:** Kaldırıldı.
- **Giriş:** E-posta formatı, bot koruması, şifre kuralları.

---

## 5) Sık hatalar

| Hata | Çözüm |
|------|--------|
| Network Error (giriş) | Backend açık mı? `.env` IP doğru mu? Metro `npm start -c` |
| EPERM prisma generate | Backend’i kapat (`Ctrl+C`), sonra `npx prisma generate` |
| Port dolu | `backend/.env` → `PORT=3002`, mobil `.env` portunu da değiştir |
| Form çok hızlı | Girişte 1–2 sn bekleyin |

---

## Windows kısayol

- `start-backend.cmd` — backend başlatır  
- `start-mobile.cmd` — mobil Metro başlatır (önce `.env` doldurun)

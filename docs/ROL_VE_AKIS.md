# Smart Campus Mobile — Roller ve ekran akisi

Bu dokuman, uygulamanin **kim hangi ekranla basliyor**, **hangi API** hangi role acik ve **demo hesaplar** ile entegre durumu ozetler.

---

## 1) Roller (backend `UserRole`)

| Rol | Kod | Kim |
|-----|-----|-----|
| Ogrenci | `STUDENT` | Uygulamada **Create account** ile kayit olan herkes |
| Ogretim uyesi | `FACULTY` | Sadece yonetici / veritabani ile olusturulur (kayit ekrani ogrenci uretir) |
| Yonetici | `ADMIN` | Seed veya veritabani ile olusturulur |

---

## 2) Giris sonrasi ilk ekran (mobil)

| Rol | Ilk ekran | Aciklama |
|-----|-----------|----------|
| `STUDENT` | **Campus home** | Duyurular, etkinlikler, program, siniflar, geri bildirim |
| `FACULTY` | **Faculty home** | Kisa yollar: campus hub, program, siniflar, geri bildirim |
| `ADMIN` | **Admin panel** | Resmi duyurular, campus modulu, geri bildirim kutusu |

Kod: `mobile/navigation/roleHome.js` → `getHomeRouteForRole`.

---

## 3) Hangi sayfa kime?

### Ogrenci (`STUDENT`)

- **Campus home**: ana panel (ikonlu kisayollar + ozet kartlar).
- **Campus Announcements / Events / …**: senin birlestirdigin kampüs modulu (liste/detay/ekleme API admin ise 403 olabilir; okuma calisir).
- **Feedback**: geri bildirim gonderme.
- **Register**: yeni ogrenci hesabi (rol hep `STUDENT`).

### Ogretim uyesi (`FACULTY`)

- **Faculty home**: ikonlu kartlar.
- **Campus home** ve alt sayfalar: ogrenci ile ayni veri kaynaklari (GET duyuru/etkinlik artik tum rollere acik).
- **Feedback**: mesaj gonderebilir.

### Yonetici (`ADMIN`)

- **Admin panel**: ikonlu yonetici hub.
- **Announcements** (eski ekran): sunucudaki resmi duyuru listesi (admin API).
- **Campus home / modul**: kampüs icerigi yonetimi / goruntuleme.
- **Feedback**: kendi gonderdigi geri bildirimler; tum talepleri yonetmek icin ayri admin API (`/api/feedback/all`) mobilde tam ekran yok — ileride eklenebilir.

---

## 4) Demo hesaplar (seed)

Backend dizininde sirasiyla:

```bash
npx prisma migrate dev
npx prisma db seed
```

Varsayilan kullanicilar (`backend/prisma/seed.js`):

| Rol | E-posta | Sifre |
|-----|---------|-------|
| ADMIN | `admin@smartcampus.local` | `Admin123!` |
| FACULTY | `faculty@smartcampus.local` | `Faculty123!` |

**Uretimde** bu sifreleri degistirin; seed sadece gelistirme icindir.

---

## 5) API — kim neye erisebilir?

- `POST /api/auth/register` → sadece **STUDENT** olusturur.
- `GET /api/auth/me` → giris yapmamis her rol (token ile) profil; uygulama acilis dogrulamasi burada.
- `GET /api/announcements`, `GET /api/events` → **STUDENT, FACULTY, ADMIN** (okuma).
- `POST/DELETE` duyuru & etkinlik (`/api/announcements`, `/api/events`) → **ADMIN, FACULTY** (ogrenci sadece GET).
- `GET /api/schedule`, `GET /api/schedule/classrooms/all` → tokenli tum roller.
- `POST /api/feedback`, `GET /api/feedback/my` → tokenli tum roller.
- `GET /api/feedback/all`, `PUT .../status` → **ADMIN**.

---

## 6) Ag adresleri

- **Telefon + Expo Go**: `mobile/.env` icinde `EXPO_PUBLIC_API_URL=http://<PC_WiFi_IP>:3000`
- **Backend**: `backend/.env` icinde `DATABASE_URL` (PostgreSQL)

---

## 7) Dosya haritasi (ozet)

| Dosya | Is |
|-------|-----|
| `mobile/navigation/roleHome.js` | Role gore ilk rota |
| `mobile/screens/AdminDashboardScreen.js` | Admin ikon paneli |
| `mobile/screens/FacultyHomeScreen.js` | Ogretim uyesi ikon paneli |
| `mobile/screens/CampusHomeScreen.js` | Ogrenci ana campus + ikonlar |
| `mobile/App.js` | Acilista `GET /api/auth/me` ile rota |
| `backend/routes/authRoutes.js` | `GET /me` |
| `backend/prisma/schema.prisma` | `FACULTY` enum |

Bu yapi, tipik Smart Campus mobil uygulamalarindaki **rol bazli hub** modeline uyarlanmistir.

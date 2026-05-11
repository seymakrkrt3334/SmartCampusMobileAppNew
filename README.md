# SmartCampusMobileApp

Smart Campus uygulamasi uc parcadan olusur:

- `mobile`: Expo React Native mobil uygulama
- `backend`: Express + Prisma API
- `admin-portal`: Vite React web panel

## 1) Gereksinimler

- Node.js 18+
- npm
- PostgreSQL (localhost:5432)

## 2) PostgreSQL

PostgreSQL kurulduktan sonra bir veritabani olusturun:

- DB adi: `campus_app`
- user: `postgres`
- sifre: kurulumda belirledigin sifre

## 3) Backend kurulum

`backend/.env` dosyasi:

```env
DATABASE_URL="postgresql://postgres:SIFREN@localhost:5432/campus_app?schema=public"
JWT_SECRET="dev_jwt_secret_change_me"
PORT=3000
```

Komutlar:

```bash
cd backend
npm install
npx prisma generate
npx prisma migrate dev --name add_campus_module_models
node index.js
```

Backend ayaga kalkinca: `http://localhost:3000/`

## 4) Mobile kurulum

### Expo Go + telefon: Network Error cozumu

Mobil uygulama backend adresini `mobile/.env` icinden okur:

1. Bilgisayarda `cmd` ac, `ipconfig` yaz.
2. **Kablosuz LAN bagdastiricisi** (veya Ethernet) altindaki **IPv4 Adresi**ni not et (ornek `192.168.1.24`).
3. Telefon ile bilgisayar **aynı Wi-Fi**de olmali.
4. `mobile` klasorunde `.env` dosyasi olustur (ornek icin `mobile/.env.example` dosyasina bak):

```env
EXPO_PUBLIC_API_URL=http://192.168.1.24:3000
```

5. Backend `node index.js` calisirken (port 3000), Metro’yu durdurup tekrar baslat: `Ctrl+C`, sonra `npm start`.

> `localhost` sadece emülator/web icin mantiklidir; fiziksel telefonda bilgisayarin LAN IP’si sarttir.

```bash
cd mobile
npm install
npm start
```

Uygulama acildiktan sonra (ozet):

- **Ogrenci**: **Campus home** (ana panel, ikonlar).
- **Ogretim uyesi (`FACULTY`)**: **Faculty home** (kisayollar).
- **Admin**: **Admin panel** (ikonlar; buradan resmi duyurular / campus modulu / feedback).

Ayrintili tablo, demo hesaplar ve API matrisi: [docs/ROL_VE_AKIS.md](docs/ROL_VE_AKIS.md)

Demo kullanicilari yuklemek icin (`backend` klasorunde, migrate sonrasi):

```bash
npx prisma migrate dev
npx prisma db seed
```

## 5) Yeni eklenen Campus Module ozeti

- Campus Home
- Campus Announcements (liste, detay, ekleme, silme)
- Campus Events (liste, detay, ekleme, silme)
- Campus Schedule
- Campus Classrooms

## 6) Sik hata cozumleri

- `P1001 Can't reach database`: PostgreSQL servisi acik degil veya `DATABASE_URL` yanlis.
- `Invalid token`: tekrar login olun.
- `Cannot find module generated/prisma`: `npx prisma generate` tekrar calistirin.
- `Network Error` / Create Account sonsuz loading: `mobile/.env` icinde `EXPO_PUBLIC_API_URL` bilgisayarin Wi-Fi IPv4 adresi olmali; Metro yeniden baslatilmali; backend acik olmali.
- Windows `EPERM` / `query_engine-windows.dll.node` kilidi: Tum `node.exe` ve Cursor’u kapat, `backend` icinde `npx prisma generate`. (Projede Prisma client artik `node_modules/@prisma/client` altinda; `generated/prisma` kullanilmiyor.)

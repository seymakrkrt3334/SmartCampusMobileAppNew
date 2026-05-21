# Mesajlaşma ve bildirim kuralları

## Veri modeli

- `CourseScheduleEntry.instructorUserId`: Ders satırının öğretim üyesi kullanıcı kaydı. Öğrencinin mesaj alıcı listesi bu alanlardan **benzersiz** öğretim üyelerini çıkarır.
- `FacultyProgramClass`: Akademisyenin hangi program sınıflarına atandığı (hocanın öğrenci listesi için).

## Seed (`npm run db:seed`)

- `prisma/seedFacultyMessaging.js`: Toplam **200** öğretim üyesi havuzu (fakülte sayısına eşit dağıtım; HKÜ kataloğunda 10 fakülte → fakülte başına 20), **tüm havuz için `name` benzersiz**; yaklaşık **%25** İngilizce/uluslararası isim. Her **program sınıfı** için **6** öğretim üyesi ataması ve ders satırlarına `instructorUserId` bağlama.
- Demo: `faculty@smartcampus.local` Yazılım Müh. 2. sınıf programında ilk ders satırlarında kullanılır.

## API

- `GET /api/feedback/recipients?q=`
  - **Öğrenci:** Yalnızca kendi `programClassId` programındaki ders öğretim üyeleri.
  - **Öğretim üyesi:** Yalnızca atandığı sınıflardaki öğrenciler.
  - **Yönetici:** Öğrenci + öğretim üyesi (geniş liste).
- `POST /api/feedback`: Öğrenci→hoca ve hoca→öğrenci sunucu tarafında yukarıdaki listelerle doğrulanır. Öğrenci **yöneticiye** yeni mesaj gönderemez.
- `PATCH /api/campus/notifications/read-all?type=MESSAGE`: Yalnızca mesaj bildirimlerini okundu işaretle (panel açılınca mobil uygulama çağırır).

## Bildirim metinleri

- Öğrenci hocaya yazdığında (veya öğrenci yanıtı): alıcı hocada **"Yeni bir mesajınız var"**.
- Hoca öğrenciye yanıt verdiğinde: öğrencide **"Hocanız [Ad] mesajınızı yanıtladı"**.
- Hoca öğrenciye ilk mesaj: **"[Hoca adı] size mesaj gönderdi"**.

## Mobil

- **Mesaj** ekranında rol bazlı açıklama metni; öğrenci için manuel alıcı alanı kapalı (yalnızca liste).
- **Bildirimler** ekranı açılınca `MESSAGE` tipi bildirimler okundu olarak işaretlenir (rozet güncellenir).

## Terminal

```bash
cd backend
npx prisma db push
npm run db:seed
npm start
```

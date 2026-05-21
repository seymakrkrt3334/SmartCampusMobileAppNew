# Sınıflar (Classrooms) — Mimari ve Entegrasyon

Bu doküman, **Smart Campus** projesindeki “Sınıflar” modülünün veritabanı, backend algoritması ve React Native arayüzü ile nasıl çalıştığını açıklar. Proje **SQL (SQLite/Prisma)** kullanır; aşağıda NoSQL karşılığı da özetlenir.

---

## 1. Veritabanı şeması (SQL — mevcut proje)

### İlişki diyagramı (özet)

```
Faculty 1──* Department 1──* ProgramClass
                │                    │
                │                    └──* CourseScheduleEntry (master timetable)
                └──* Classroom
User (STUDENT) ──programClassId──► ProgramClass
User (FACULTY) ──departmentId──► Department
Event (etkinlik) ──location──► classroom adı (string eşleşme)
```

### Tablolar ve kritik alanlar

| Tablo | Rol | Kritik kolonlar |
|--------|-----|------------------|
| **User** | Giriş, fakülte filtresi | `role`, `programClassId`, `departmentId` |
| **Faculty** | Fakülte | `name` |
| **Department** | Bölüm | `facultyId` |
| **ProgramClass** | Sınıf (2. sınıf vb.) | `departmentId`, `classYear` |
| **Classroom** | Fiziksel derslik | `building`, `room`, `info`, `departmentId` |
| **CourseScheduleEntry** | Master timetable | `weekdayIndex`, `timeSlot`, `classroom`, `courseName`, `lessonKind`, `sessionDate`, `cancelledAt` |
| **Event** | Etkinlik (ek ders / toplantı) | `date`, `location`, `title` |

### Ek ders ve iptal

| Senaryo | Alan | Etki |
|---------|------|------|
| Haftalık ders | `lessonKind: THEORY/LAB`, `sessionDate: null` | Her hafta aynı gün/saat |
| Telafi / ek ders (tek tarih) | `lessonKind: MAKEUP`, `sessionDate: 2026-05-20` | Yalnızca o gün |
| Hoca iptali | `cancelledAt: DateTime` | Doluluk ve programda **yok sayılır** |

API sorguları: `cancelledAt: null` ve makeup için `sessionDate` filtresi (`scheduleController.filterScheduleEntries`).

### NoSQL (Firestore) karşılığı (referans)

| SQL | Firestore collection |
|-----|----------------------|
| CourseScheduleEntry | `schedule_entries/{id}` |
| Classroom | `classrooms/{id}` |
| User | `users/{id}` → `facultyId` |
| Event | `events/{id}` |

Doluluk hesabı yine sunucuda yapılmalı; istemci yalnızca `GET /classrooms/status` sonucunu gösterir.

---

## 2. Backend algoritması

### Endpoint

`GET /api/schedule/classrooms/status` (JWT gerekli)

Dosyalar:
- `backend/controllers/scheduleController.js` → `getClassroomsStatus`
- `backend/utils/classroomScope.js` → `buildLiveClassroomRooms`, `computeRoomStatus`

### Akış

1. **Kullanıcı bağlamı:** `User` + `programClass.department.faculty` → `facultyId`
2. **Fakülte filtresi:** `Classroom` ve bugünkü `CourseScheduleEntry` yalnızca bu fakülteye göre süzülür (öğrenci).
3. **Bugünkü master program:** `weekdayIndex = bugün`, `cancelledAt IS NULL`
4. **Bugünkü etkinlikler:** `Event.date` bugün aralığında
5. **Derslik başına occupancy:** ders slotları + etkinlik slotları birleştirilir
6. **Şu anki saat:** `nowMin = saat*60 + dakika` (simülasyon varsa `getEffectiveNow()`)
7. **Durum:**
   - `now` bir slot içindeyse → `status: "busy"`
   - değilse ve ileride slot varsa → `status: "available"` + `next`
8. **Yanıt:** `statusLabel`, `hourlySlots`, `timelineBusyRatio`, `refreshIntervalSec: 60`

### Örnek çekirdek algoritma (JavaScript)

```javascript
function computeRoomStatus(occupancy, nowMin) {
  let current = null;
  let next = null;
  for (const slot of occupancy) {
    if (nowMin >= slot.startMin && nowMin < slot.endMin) {
      current = slot;
      break;
    }
    if (slot.startMin > nowMin && !next) next = slot;
  }
  if (current) return { status: "busy", current, next };
  if (next) return { status: "available", current: null, next };
  return { status: "available", current: null, next: null };
}

// UI metni
// DOLU → "DOLU (Şu anki Ders: Matematik I)"
// BOŞ  → "BOŞ (Bir sonraki ders saat 14:00'de)"
```

### Anlık güncelleme

- Mobil: ekran açıkken **60 saniyede** bir `GET /classrooms/status` (polling).
- Hoca iptal / ek ders: veritabanı güncellenir → sonraki istekte yeni doluluk döner.
- İleride: WebSocket veya SSE ile `refreshIntervalSec` kadar gecikme kaldırılabilir.

---

## 3. React Native (Frontend)

### Mevcut ekran

`mobile/screens/CampusClassroomsScreen.js` — alt sekme **Sınıflar**

### TypeScript tipleri (referans)

`mobile/types/classrooms.ts` — API yanıtı için tip tanımları.

### UI kuralları (uygulanan)

| Kural | Uygulama |
|--------|----------|
| Fakülte filtresi | Backend `facultyId` ile |
| DOLU kırmızı | `#dc2626` banner + pill |
| BOŞ yeşil | `#16a34a` banner + pill |
| Akıllı metin | `statusLabel` API’den |
| Timeline | `hourlySlots` + `timelineBusyRatio` progress bar |
| Canlı yenileme | 60 sn `setInterval` + `useFocusEffect` |

---

## 4. Test

```bash
# Backend
cd backend && npm run restart

# Demo öğrenci token ile
curl -H "Authorization: Bearer <TOKEN>" http://localhost:3001/api/schedule/classrooms/status
```

Beklenen alanlar: `rooms[].statusLabel`, `rooms[].computed.status`, `rooms[].hourlySlots`, `refreshIntervalSec`.

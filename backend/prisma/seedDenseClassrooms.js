/* eslint-disable no-console */
/**
 * Kampüs derslikleri K-01..K-39; program satırları saat dilimine göre salonlara yayılır.
 * Gündüz (09–17) çoğu salon dolu; K-36..K-39 ve öğle arası bazı salonlar boş/etkinlik kalabilir.
 */
const PEAK_ROOMS = 35;
const FREE_ROOM_START = 36;

function kRoom(n) {
  return `Kampüs Ortak K-${String(n).padStart(2, "0")}`;
}

function slotKey(entry) {
  return `${entry.weekdayIndex ?? 0}|${String(entry.timeSlot || "").trim()}`;
}

/** Aynı gün+saatteki dersleri farklı K salonlarına dağıt (çakışmayı azalt, gündüz doluluk artar). */
function pickRoomForSlot(slotMap, entry) {
  const key = slotKey(entry);
  if (!slotMap.has(key)) slotMap.set(key, 0);
  const idx = slotMap.get(key);
  slotMap.set(key, idx + 1);
  const roomNum = (idx % PEAK_ROOMS) + 1;
  return kRoom(roomNum);
}

async function redistributeScheduleToRooms(prisma) {
  const entries = await prisma.courseScheduleEntry.findMany({
    select: { id: true, weekdayIndex: true, timeSlot: true, sortOrder: true },
    orderBy: [{ weekdayIndex: "asc" }, { timeSlot: "asc" }, { sortOrder: "asc" }, { id: "asc" }],
  });
  const slotMap = new Map();
  let updated = 0;
  for (const e of entries) {
    const classroom = pickRoomForSlot(slotMap, e);
    await prisma.courseScheduleEntry.update({
      where: { id: e.id },
      data: { classroom },
    });
    updated += 1;
  }
  return updated;
}

/** Bugün ve yakın günlerde K salonlarında örnek etkinlikler (boş/dolu çeşitliliği). */
async function ensureCampusRoomEvents(prisma) {
  const admin =
    (await prisma.user.findFirst({ where: { role: "ADMIN" }, select: { id: true } }))?.id || null;
  if (!admin) return 0;

  const now = new Date();
  const dayMs = 24 * 60 * 60 * 1000;
  const currentHour = Math.min(17, Math.max(9, now.getHours()));
  const templates = [
    { title: "Kulüp toplantısı", room: 36, hour: currentHour, dayOffset: 0, category: "Öğrenci Yaşamı" },
    { title: "Kariyer atölyesi", room: 37, hour: 14, dayOffset: 0, category: "Kariyer" },
    { title: "Proje sunum provası", room: 38, hour: 16, dayOffset: 0, category: "Akademik" },
    { title: "Teknoloji semineri", room: 12, hour: Math.max(9, currentHour - 1), dayOffset: 0, category: "Seminer" },
    { title: "Mezun buluşması hazırlık", room: 39, hour: 15, dayOffset: 1, category: "Etkinlik" },
    { title: "Staj bilgilendirme", room: 8, hour: 13, dayOffset: 2, category: "Kariyer" },
  ];

  let created = 0;
  for (const t of templates) {
    const d = new Date(now.getTime() + t.dayOffset * dayMs);
    d.setHours(t.hour, 0, 0, 0);
    const location = kRoom(t.room);
    const exists = await prisma.event.findFirst({
      where: { title: t.title, location },
    });
    if (exists) continue;
    await prisma.event.create({
      data: {
        title: t.title,
        content: `${location} salonunda kampüs etkinliği.`,
        location,
        category: t.category,
        date: d,
        authorId: admin,
      },
    });
    created += 1;
  }
  return created;
}

async function ensureDenseCampusClassrooms(prisma) {
  const yaz = await prisma.department.findFirst({
    where: { name: "Yazılım Mühendisliği" },
    select: { id: true },
  });
  const deptId =
    yaz?.id ||
    (
      await prisma.department.findFirst({
        orderBy: { id: "asc" },
        select: { id: true },
      })
    )?.id;
  if (!deptId) {
    console.log("Dense derslik: bölüm bulunamadı, atlandı.");
    return;
  }

  await prisma.classroom.deleteMany({});
  const rows = [];
  for (let i = 1; i <= 39; i += 1) {
    rows.push({
      departmentId: deptId,
      building: "Kampüs Ortak",
      room: `K-${String(i).padStart(2, "0")}`,
      info:
        i < FREE_ROOM_START
          ? "Gündüz ders programında yoğun kullanılan derslik."
          : "Etkinlik / serbest çalışma — gündüz çoğu zaman boş veya etkinlik.",
      capacity: 45,
      sortOrder: i,
    });
  }
  await prisma.classroom.createMany({ data: rows });

  const redistributed = await redistributeScheduleToRooms(prisma);
  const eventsAdded = await ensureCampusRoomEvents(prisma);

  console.log(
    `Seed OK: 39 derslik (K-01..K-${PEAK_ROOMS} programda yoğun; K-${FREE_ROOM_START}..K-39 etkinlik/boş). ` +
      `${redistributed} ders satırı salona göre dağıtıldı. ${eventsAdded} yeni etkinlik.`
  );
}

async function main() {
  const { PrismaClient } = require("@prisma/client");
  const prisma = new PrismaClient();
  try {
    await ensureDenseCampusClassrooms(prisma);
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}

module.exports = { ensureDenseCampusClassrooms, redistributeScheduleToRooms, ensureCampusRoomEvents };

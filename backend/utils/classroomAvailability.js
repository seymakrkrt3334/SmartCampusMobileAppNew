const { weekdayIndexFromLabel } = require("./scheduleWeekday");
const { parseTimeSlotRange, rangesOverlap } = require("./scheduleValidation");

const EVENT_DEFAULT_DURATION_MIN = 90;

function formatClassroomRecord(c) {
  return [c.building, c.room].filter(Boolean).join(" ").trim();
}

function parseEventRange(evDate, durationMin = EVENT_DEFAULT_DURATION_MIN) {
  const d = new Date(evDate);
  if (!Number.isFinite(d.getTime())) return null;
  const start = d.getHours() * 60 + d.getMinutes();
  const end = Math.min(start + durationMin, 24 * 60 - 1);
  return { start, end };
}

/** Derslik adı ile etkinlik konumu eşleşmesi (kısmi eşleşme). */
function roomNamesMatch(roomName, location) {
  const a = String(roomName || "").trim().toLowerCase();
  const b = String(location || "").trim().toLowerCase();
  if (!a || !b) return false;
  return a === b || b.includes(a) || a.includes(b);
}

async function collectAllClassroomNames(prisma) {
  const names = new Set();
  const fromDb = await prisma.classroom.findMany({
    where: { departmentId: { not: null } },
    select: { building: true, room: true },
  });
  for (const c of fromDb) {
    const n = formatClassroomRecord(c);
    if (n) names.add(n);
  }
  const scheduleRooms = await prisma.courseScheduleEntry.findMany({
    where: { cancelledAt: null },
    select: { classroom: true },
    distinct: ["classroom"],
  });
  for (const row of scheduleRooms) {
    const n = String(row.classroom || "").trim();
    if (n && n !== "-") names.add(n);
  }
  return [...names].sort((a, b) => a.localeCompare(b, "tr"));
}

/**
 * Belirli gün + saat aralığında boş / dolu derslikleri döner.
 * @param {object} opts
 * @param {string} opts.dayOfWeek - Pazartesi vb.
 * @param {string} opts.timeSlot - 09:00 - 10:50
 * @param {string} [opts.eventDateIso] - YYYY-MM-DD veya tam ISO; etkinlik çakışması için
 */
async function getClassroomAvailability(prisma, { dayOfWeek, timeSlot, eventDateIso }) {
  const slotParsed = parseTimeSlotRange(timeSlot);
  if (!slotParsed) {
    return {
      ok: false,
      message:
        'Saat aralığı "09:00 - 10:50" formatında olmalı (08:00–22:00, bitiş başlangıçtan sonra).',
    };
  }

  const dayLabel = String(dayOfWeek || "").trim();
  const weekdayIndex = weekdayIndexFromLabel(dayLabel);
  if (weekdayIndex < 1 || weekdayIndex > 7) {
    return { ok: false, message: "Geçerli bir gün seçin (Pazartesi–Pazar)." };
  }

  const range = { start: slotParsed.start, end: slotParsed.end };
  const allNames = await collectAllClassroomNames(prisma);

  const scheduleRows = await prisma.courseScheduleEntry.findMany({
    where: { weekdayIndex, cancelledAt: null },
    select: {
      id: true,
      classroom: true,
      timeSlot: true,
      courseName: true,
      courseCode: true,
      instructor: true,
      dayOfWeek: true,
    },
  });

  let eventRows = [];
  if (eventDateIso) {
    const anchor = new Date(eventDateIso);
    if (!Number.isFinite(anchor.getTime())) {
      return { ok: false, message: "Geçerli bir tarih girin." };
    }
    const startOfDay = new Date(anchor);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(anchor);
    endOfDay.setHours(23, 59, 59, 999);
    eventRows = await prisma.event.findMany({
      where: { date: { gte: startOfDay, lte: endOfDay } },
      select: { id: true, title: true, location: true, date: true, category: true },
    });
  }

  const conflictsByRoom = new Map();

  for (const row of scheduleRows) {
    const rowRange = parseTimeSlotRange(row.timeSlot);
    if (!rowRange || !rangesOverlap(range, rowRange)) continue;
    const room = String(row.classroom || "").trim();
    if (!room || room === "-") continue;
    conflictsByRoom.set(room, {
      kind: "class",
      title: row.courseName,
      timeSlot: row.timeSlot,
      instructor: row.instructor,
      courseCode: row.courseCode,
    });
  }

  for (const ev of eventRows) {
    const evRange = parseEventRange(ev.date);
    if (!evRange || !rangesOverlap(range, evRange)) continue;
    const loc = String(ev.location || "").trim();
    if (!loc) continue;
    for (const name of allNames) {
      if (roomNamesMatch(name, loc)) {
        conflictsByRoom.set(name, {
          kind: "event",
          title: ev.title,
          timeSlot: null,
          location: loc,
        });
      }
    }
    if (!allNames.some((n) => roomNamesMatch(n, loc))) {
      conflictsByRoom.set(loc, {
        kind: "event",
        title: ev.title,
        location: loc,
      });
    }
  }

  const freeClassrooms = [];
  const busyClassrooms = [];

  for (const name of allNames) {
    const conflict = conflictsByRoom.get(name);
    if (conflict) {
      busyClassrooms.push({ name, conflict });
    } else {
      freeClassrooms.push({ name });
    }
  }

  for (const [room, conflict] of conflictsByRoom.entries()) {
    if (!allNames.includes(room)) {
      busyClassrooms.push({ name: room, conflict });
    }
  }

  busyClassrooms.sort((a, b) => a.name.localeCompare(b.name, "tr"));
  freeClassrooms.sort((a, b) => a.name.localeCompare(b.name, "tr"));

  return {
    ok: true,
    dayOfWeek: dayLabel,
    weekdayIndex,
    timeSlot: slotParsed.normalized,
    range,
    freeClassrooms,
    busyClassrooms,
    totalRooms: allNames.length,
  };
}

/** Etkinlik / telafi yayınında derslik müsait mi? (liste ile aynı mantık) */
async function assertClassroomFree(prisma, { location, date, durationMin, timeSlot, dayOfWeek }) {
  const loc = String(location || "").trim();
  if (!loc || loc === "Campus") return { ok: true };

  const d = new Date(date);
  if (!Number.isFinite(d.getTime())) {
    return { ok: false, message: "Geçerli etkinlik tarihi gerekli." };
  }

  const TR = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];
  const dayLabel = String(dayOfWeek || "").trim() || TR[d.getDay()];

  let slot = String(timeSlot || "").trim();
  if (!slot) {
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    const endMin = Math.min(
      d.getHours() * 60 + d.getMinutes() + (durationMin || EVENT_DEFAULT_DURATION_MIN),
      22 * 60
    );
    const endH = Math.floor(endMin / 60);
    const endM = endMin % 60;
    slot = `${hh}:${mm} - ${String(endH).padStart(2, "0")}:${String(endM).padStart(2, "0")}`;
  }

  const eventDateIso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}T12:00:00`;

  const result = await getClassroomAvailability(prisma, {
    dayOfWeek: dayLabel,
    timeSlot: slot,
    eventDateIso,
  });

  if (!result.ok) return result;

  const busy = result.busyClassrooms.find((b) => roomNamesMatch(b.name, loc));
  if (busy) {
    return {
      ok: false,
      message: `Seçilen saatte "${loc}" dolu (${busy.conflict.title || "çakışan kayıt"}).`,
    };
  }
  return { ok: true };
}

module.exports = {
  collectAllClassroomNames,
  getClassroomAvailability,
  assertClassroomFree,
  roomNamesMatch,
  EVENT_DEFAULT_DURATION_MIN,
};

const { TR_DAY_INDEX, weekdayIndexFromLabel } = require("./scheduleWeekday");

function roomNamesMatch(roomName, location) {
  const a = String(roomName || "").trim().toLowerCase();
  const b = String(location || "").trim().toLowerCase();
  if (!a || !b) return false;
  return a === b || b.includes(a) || a.includes(b);
}

const VALID_DAYS = Object.keys(TR_DAY_INDEX);
const TIME_SLOT_RE = /^(\d{1,2}:\d{2})\s*[-–]\s*(\d{1,2}:\d{2})$/;

function parseClockToMinutes(clock) {
  const m = String(clock || "")
    .trim()
    .match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const h = Math.min(23, Math.max(0, parseInt(m[1], 10)));
  const min = Math.min(59, Math.max(0, parseInt(m[2], 10)));
  return h * 60 + min;
}

function parseTimeSlotRange(timeSlot) {
  const raw = String(timeSlot || "").trim();
  const m = raw.match(TIME_SLOT_RE);
  if (!m) return null;
  const start = parseClockToMinutes(m[1]);
  const end = parseClockToMinutes(m[2]);
  if (start == null || end == null) return null;
  if (start >= end) return null;
  if (start < 8 * 60 || end > 22 * 60) return null;
  return { start, end, normalized: `${pad(m[1])} - ${pad(m[2])}` };
}

function pad(clock) {
  const m = String(clock).trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return clock;
  return `${String(parseInt(m[1], 10)).padStart(2, "0")}:${m[2]}`;
}

function validateDayOfWeek(dayOfWeek) {
  const label = String(dayOfWeek || "").trim();
  if (!VALID_DAYS.includes(label)) {
    return {
      ok: false,
      message: `Geçerli bir gün seçin: ${VALID_DAYS.join(", ")}.`,
    };
  }
  return { ok: true, value: label, weekdayIndex: weekdayIndexFromLabel(label) };
}

function validateTimeSlot(timeSlot) {
  const parsed = parseTimeSlotRange(timeSlot);
  if (!parsed) {
    return {
      ok: false,
      message: 'Saat aralığı "09:00 - 09:50" formatında olmalı (08:00–22:00 arası, bitiş başlangıçtan sonra).',
    };
  }
  return { ok: true, value: parsed.normalized, range: parsed };
}

function rangesOverlap(a, b) {
  return a.start < b.end && b.start < a.end;
}

function validateScheduleEntryFields(body) {
  const errors = [];
  if (!body?.programClassId) errors.push("programClassId gerekli.");
  if (!body?.courseName || !String(body.courseName).trim()) errors.push("Ders adı gerekli.");
  if (body?.courseName && String(body.courseName).trim().length > 120) {
    errors.push("Ders adı en fazla 120 karakter.");
  }
  const day = validateDayOfWeek(body?.dayOfWeek);
  if (!day.ok) errors.push(day.message);
  const slot = validateTimeSlot(body?.timeSlot);
  if (!slot.ok) errors.push(slot.message);
  if (errors.length) {
    return { ok: false, message: errors.join(" ") };
  }
  return {
    ok: true,
    dayOfWeek: day.value,
    weekdayIndex: day.weekdayIndex,
    timeSlot: slot.value,
    range: slot.range,
    courseName: String(body.courseName).trim(),
  };
}

async function findScheduleConflicts(prisma, { programClassId, dayOfWeek, range, classroom, excludeId }) {
  const where = {
    programClassId: Number(programClassId),
    dayOfWeek: String(dayOfWeek).trim(),
    cancelledAt: null,
    ...(excludeId ? { NOT: { id: Number(excludeId) } } : {}),
  };
  const rows = await prisma.courseScheduleEntry.findMany({ where });
  const conflicts = [];
  const room = String(classroom || "").trim();
  for (const row of rows) {
    const existing = parseTimeSlotRange(row.timeSlot);
    if (!existing || !rangesOverlap(range, existing)) continue;
    if (room && room !== "-" && roomNamesMatch(row.classroom, room)) {
      conflicts.push({
        type: "classroom",
        message: `${dayOfWeek} ${row.timeSlot} saatinde "${room}" dersliği dolu (${row.courseName}).`,
      });
      continue;
    }
    conflicts.push({
      type: "class",
      message: `${dayOfWeek} ${row.timeSlot} ile çakışan ders: ${row.courseName}.`,
    });
  }
  return conflicts;
}

module.exports = {
  VALID_DAYS,
  validateDayOfWeek,
  validateTimeSlot,
  validateScheduleEntryFields,
  parseTimeSlotRange,
  findScheduleConflicts,
  rangesOverlap,
};

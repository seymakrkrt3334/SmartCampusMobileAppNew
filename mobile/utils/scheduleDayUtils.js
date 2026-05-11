const TR_DAYS = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];
export const WEEK_ORDER = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];

export function getTodayTrDay() {
  return TR_DAYS[new Date().getDay()];
}

/** "09:00" veya "9:00" → dakika (gece yarısından) */
export function parseClockToMinutes(clock) {
  const m = String(clock || "")
    .trim()
    .match(/(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const h = Math.min(23, Math.max(0, parseInt(m[1], 10)));
  const min = Math.min(59, Math.max(0, parseInt(m[2], 10)));
  return h * 60 + min;
}

/** "09:00 - 10:50" veya "09:55 – 11:25" */
export function parseSlotRange(timeSlot) {
  const raw = String(timeSlot || "").replace(/–/g, "-");
  const parts = raw.split(/\s*-\s*/);
  if (parts.length < 2) return null;
  const a = parseClockToMinutes(parts[0]);
  const b = parseClockToMinutes(parts[1]);
  if (a == null || b == null) return null;
  return { start: Math.min(a, b), end: Math.max(a, b) };
}

const DAY_START = 8 * 60;
const DAY_END = 20 * 60;

export function minutesToGridOffset(minutes, gridHeight) {
  const span = DAY_END - DAY_START;
  if (span <= 0) return 0;
  return ((minutes - DAY_START) / span) * gridHeight;
}

export function slotToLayout(timeSlot, gridHeight) {
  const slot = parseSlotRange(timeSlot);
  if (!slot) return null;
  const top = minutesToGridOffset(slot.start, gridHeight);
  const bottom = minutesToGridOffset(slot.end, gridHeight);
  const height = Math.max(bottom - top, 40);
  if (slot.end < DAY_START || slot.start > DAY_END) return null;
  const clampedTop = Math.max(0, top);
  const clampedBottom = Math.min(gridHeight, top + height);
  return { top: clampedTop, height: Math.max(clampedBottom - clampedTop, 36) };
}

export function nowLineOffset(gridHeight) {
  const now = new Date();
  const m = now.getHours() * 60 + now.getMinutes();
  if (m < DAY_START || m >= DAY_END) return null;
  return minutesToGridOffset(m, gridHeight);
}

/** Bugünün dersleri + şu an / sıradaki ders (ana sayfa kartı için) */
export function pickUpNextFromSchedule(scheduleItems) {
  const today = getTodayTrDay();
  const todayItems = (scheduleItems || []).filter((x) => x.day === today);
  if (!todayItems.length) return { kind: "empty", todayItems: [] };

  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();

  let current = null;
  let next = null;
  const sorted = [...todayItems].sort((a, b) => {
    const sa = parseSlotRange(a.time);
    const sb = parseSlotRange(b.time);
    return (sa?.start ?? 0) - (sb?.start ?? 0);
  });

  for (const it of sorted) {
    const s = parseSlotRange(it.time);
    if (!s) continue;
    if (nowMin >= s.start && nowMin < s.end) {
      current = { item: it, slot: s };
      break;
    }
    if (nowMin < s.start && !next) {
      next = { item: it, slot: s };
    }
  }

  if (current) {
    const progress = (nowMin - current.slot.start) / Math.max(1, current.slot.end - current.slot.start);
    const endsInMin = Math.max(0, current.slot.end - nowMin);
    return {
      kind: "current",
      item: current.item,
      progress: Math.min(1, Math.max(0, progress)),
      endsInMin,
      todayItems: sorted,
    };
  }
  if (next) {
    const startsInMin = Math.max(0, next.slot.start - nowMin);
    return { kind: "next", item: next.item, startsInMin, todayItems: sorted };
  }
  return { kind: "done", todayItems: sorted };
}

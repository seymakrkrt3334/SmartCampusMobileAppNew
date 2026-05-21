import { parseSlotRange } from "./scheduleDayUtils";

const VALID_DAYS = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];

export function validateDayOfWeek(day) {
  const label = String(day || "").trim();
  if (!VALID_DAYS.includes(label)) {
    return { ok: false, message: `Geçerli bir gün seçin (${VALID_DAYS.join(", ")}).` };
  }
  return { ok: true, value: label };
}

export function validateTimeSlot(timeSlot) {
  const raw = String(timeSlot || "").trim();
  if (!raw) {
    return { ok: false, message: "Saat aralığı zorunludur." };
  }
  const range = parseSlotRange(raw);
  if (!range) {
    return {
      ok: false,
      message: 'Saat "09:00 - 09:50" formatında olmalı (bitiş, başlangıçtan sonra).',
    };
  }
  if (range.start < 8 * 60 || range.end > 22 * 60) {
    return { ok: false, message: "Ders saati 08:00–22:00 aralığında olmalı." };
  }
  return { ok: true, value: raw };
}

export function validateScheduleForm(form) {
  const day = validateDayOfWeek(form.dayOfWeek);
  if (!day.ok) return day;
  const slot = validateTimeSlot(form.timeSlot);
  if (!slot.ok) return slot;
  if (!String(form.courseName || "").trim()) {
    return { ok: false, message: "Ders adı zorunludur." };
  }
  return { ok: true };
}

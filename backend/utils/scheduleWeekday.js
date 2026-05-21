const TR_DAY_INDEX = {
  Pazartesi: 1,
  Salı: 2,
  Çarşamba: 3,
  Perşembe: 4,
  Cuma: 5,
  Cumartesi: 6,
  Pazar: 7,
};

function weekdayIndexFromLabel(dayOfWeek) {
  const key = String(dayOfWeek || "").trim();
  return TR_DAY_INDEX[key] ?? 1;
}

function normalizeLessonKind(raw) {
  const v = String(raw || "THEORY").trim().toUpperCase();
  if (v === "LAB") return "LAB";
  if (v === "MAKEUP" || v === "EXTRA") return "MAKEUP";
  return "THEORY";
}

module.exports = {
  TR_DAY_INDEX,
  weekdayIndexFromLabel,
  normalizeLessonKind,
};

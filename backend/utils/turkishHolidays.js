/** Türkiye resmi tatiller (YYYY-MM-DD). Dini bayramlar örnek yıllar — her yıl seed ile genişletilebilir. */
const OFFICIAL_HOLIDAYS = [
  { date: "2025-01-01", title: "Yılbaşı" },
  { date: "2025-04-23", title: "Ulusal Egemenlik ve Çocuk Bayramı" },
  { date: "2025-05-01", title: "Emek ve Dayanışma Günü" },
  { date: "2025-05-19", title: "Atatürk'ü Anma, Gençlik ve Spor Bayramı" },
  { date: "2025-03-30", title: "Ramazan Bayramı (1. gün)" },
  { date: "2025-03-31", title: "Ramazan Bayramı (2. gün)" },
  { date: "2025-04-01", title: "Ramazan Bayramı (3. gün)" },
  { date: "2025-06-06", title: "Kurban Bayramı (1. gün)" },
  { date: "2025-06-07", title: "Kurban Bayramı (2. gün)" },
  { date: "2025-06-08", title: "Kurban Bayramı (3. gün)" },
  { date: "2025-06-09", title: "Kurban Bayramı (4. gün)" },
  { date: "2025-07-15", title: "Demokrasi ve Milli Birlik Günü" },
  { date: "2025-08-30", title: "Zafer Bayramı" },
  { date: "2025-10-29", title: "Cumhuriyet Bayramı" },
  { date: "2026-01-01", title: "Yılbaşı" },
  { date: "2026-04-23", title: "Ulusal Egemenlik ve Çocuk Bayramı" },
  { date: "2026-05-01", title: "Emek ve Dayanışma Günü" },
  { date: "2026-05-19", title: "Atatürk'ü Anma, Gençlik ve Spor Bayramı" },
  { date: "2026-07-15", title: "Demokrasi ve Milli Birlik Günü" },
  { date: "2026-08-30", title: "Zafer Bayramı" },
  { date: "2026-10-29", title: "Cumhuriyet Bayramı" },
];

function toIsoDate(d) {
  const x = d instanceof Date ? d : new Date(d);
  const y = x.getFullYear();
  const m = String(x.getMonth() + 1).padStart(2, "0");
  const day = String(x.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function getHolidayForDate(dateInput) {
  const key = toIsoDate(dateInput);
  const hit = OFFICIAL_HOLIDAYS.find((h) => h.date === key);
  if (!hit) return null;
  return {
    date: key,
    title: hit.title,
    message: `Bugün resmi bayramdır (${hit.title}). Ders yapılmaz.`,
  };
}

function isOfficialHoliday(dateInput) {
  return Boolean(getHolidayForDate(dateInput));
}

module.exports = {
  OFFICIAL_HOLIDAYS,
  getHolidayForDate,
  isOfficialHoliday,
  toIsoDate,
};

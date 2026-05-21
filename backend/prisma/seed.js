/* eslint-disable no-console */
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const bcrypt = require("bcrypt");
const { PrismaClient } = require("@prisma/client");
const { ensureDepartmentClassrooms } = require("../utils/ensureDepartmentClassrooms");
const { studentPassword, demoAdminPassword, demoStudentPassword, demoFacultyPassword, facultyPasswordFromEmail } = require("../utils/demoPasswords");
const { ensureFacultyPoolsAndSchedules } = require("./seedFacultyMessaging");
const { ensureDenseCampusClassrooms } = require("./seedDenseClassrooms");
const { ensureDemoNotifications } = require("./seedDemoNotifications");
const { ensureEveryFacultyWeeklySchedule } = require("./seedFacultyPersonalSchedules");
const { ensureFacultyUniqueNames } = require("../utils/ensureFacultyUniqueNames");

const prisma = new PrismaClient();

function assertPrismaClientSynced() {
  if (!prisma.campusDailyMenu) {
    console.error(
      "\n[seed] Prisma Client şema ile uyumlu değil (campusDailyMenu yok).\n" +
        "  1) Çalışan backend sürecini kapatın (node index.js).\n" +
        "  2) Backend klasöründe: npm run db:generate  (EPERM hatası: tüm node süreçlerini kapatın)\n" +
        "  3) Tekrar: npm run db:seed\n"
    );
    process.exit(1);
  }
}

/** HKÜ yapısı: resmi site / aday sayfası ile uyumlu özet (Tıp ve Diş hekimliği yok; 4 yıllık lisans + 2 yıllık önlisans MYO). */
const HKU_FACULTIES = [
  {
    name: "Eğitim Fakültesi",
    sortOrder: 10,
    departments: [
      "İngilizce Öğretmenliği",
      "Okul Öncesi Öğretmenliği",
      "Özel Eğitim Öğretmenliği",
      "Rehberlik ve Psikolojik Danışmanlık",
      "Sınıf Öğretmenliği",
    ],
    years: 4,
  },
  {
    name: "Güzel Sanatlar ve Mimarlık Fakültesi",
    sortOrder: 20,
    departments: ["Mimarlık", "İç Mimarlık ve Çevre Tasarımı"],
    years: 4,
  },
  {
    name: "Havacılık ve Uzay Bilimleri Fakültesi",
    sortOrder: 30,
    departments: ["Havacılık ve Uzay Mühendisliği", "Havacılık Yönetimi", "Pilotaj"],
    years: 4,
  },
  {
    name: "Hukuk Fakültesi",
    sortOrder: 40,
    departments: ["Hukuk"],
    years: 4,
  },
  {
    name: "İktisadi, İdari ve Sosyal Bilimler Fakültesi",
    sortOrder: 50,
    departments: [
      "Bankacılık ve Sigortacılık",
      "İktisat",
      "İşletme",
      "Psikoloji",
      "Siyaset Bilimi ve Uluslararası İlişkiler",
      "Uluslararası Ticaret ve Lojistik",
    ],
    years: 4,
  },
  {
    name: "İletişim Fakültesi",
    sortOrder: 60,
    departments: ["Yeni Medya ve İletişim", "Halkla İlişkiler ve Tanıtım", "Görsel İletişim Tasarımı"],
    years: 4,
  },
  {
    name: "Mühendislik Fakültesi",
    sortOrder: 70,
    departments: [
      "Bilgisayar Mühendisliği",
      "Elektrik-Elektronik Mühendisliği",
      "Endüstri Mühendisliği",
      "İnşaat Mühendisliği",
      "Makine Mühendisliği",
      "Yazılım Mühendisliği",
    ],
    years: 4,
  },
  {
    name: "Sağlık Bilimleri Fakültesi",
    sortOrder: 80,
    departments: ["Beslenme ve Diyetetik", "Fizyoterapi ve Rehabilitasyon", "Hemşirelik"],
    years: 4,
  },
  {
    name: "Turizm Fakültesi",
    sortOrder: 90,
    departments: ["Gastronomi ve Mutfak Sanatları", "Turizm İşletmeciliği"],
    years: 4,
  },
  {
    name: "Meslek Yüksekokulu",
    sortOrder: 100,
    departments: [
      "Bilgisayar Programcılığı",
      "Adalet",
      "Anestezi",
      "Diyaliz",
      "İlk ve Acil Yardım",
      "Sivil Havacılık Kabin Hizmetleri",
      "Siber Güvenlik",
    ],
    years: 2,
  },
];

function programClassCreates(years) {
  return Array.from({ length: years }, (_, i) => ({ classYear: i + 1 }));
}

/** Örnek haftalık program: her iş günü 4–5 teori + haftada 2 lab (HKÜ Yazılım Müh. 2. sınıf demo). */
function yazilimYear2WeekEntries(programClassId) {
  const T = "THEORY";
  const L = "LAB";
  const row = (
    dayOfWeek,
    weekdayIndex,
    sortOrder,
    lessonKind,
    timeSlot,
    courseCode,
    courseName,
    classroom,
    instructor
  ) => ({
    programClassId,
    dayOfWeek,
    weekdayIndex,
    sortOrder,
    lessonKind,
    timeSlot,
    courseCode,
    courseName,
    classroom,
    instructor,
  });

  return [
    row("Pazartesi", 1, 1, T, "09:00 - 09:50", "BMÜ 210", "Veri Yapıları", "Mühendislik B-201", "Dr. A. Yılmaz"),
    row("Pazartesi", 1, 2, T, "10:00 - 10:50", "BMÜ 212", "İşletim Sistemleri", "Mühendislik B-201", "Dr. A. Yılmaz"),
    row("Pazartesi", 1, 3, T, "11:00 - 11:50", "YZM 201", "Nesne Yönelimli Programlama", "Mühendislik B-203", "Dr. M. Kaya"),
    row("Pazartesi", 1, 4, T, "13:00 - 13:50", "MAT 205", "Ayrık Matematik", "Mühendislik A-101", "Dr. E. Demir"),
    row("Pazartesi", 1, 5, T, "14:00 - 14:50", "YD 103", "İngilizce III", "YDYO D-12", "Öğr. Gör. S. Arslan"),

    row("Salı", 2, 1, T, "09:00 - 09:50", "YZM 100", "Yazılım Mühendisliğine Giriş", "Mühendislik B-201", "Prof. Dr. H. Öztürk"),
    row("Salı", 2, 2, T, "10:00 - 10:50", "YZM 215", "Web Programlama", "Mühendislik B-203", "Dr. M. Kaya"),
    row("Salı", 2, 3, T, "11:00 - 11:50", "BMÜ 318", "Veritabanları", "Mühendislik B-205", "Dr. C. Şahin"),
    row("Salı", 2, 4, T, "13:00 - 15:40", "MAT 301", "Diferansiyel Denklemler", "Mühendislik A-105", "Dr. E. Demir"),

    row("Çarşamba", 3, 1, T, "09:00 - 09:50", "MAT 204", "Olasılık ve İstatistik", "Mühendislik A-101", "Dr. E. Demir"),
    row("Çarşamba", 3, 2, T, "10:00 - 10:50", "BMÜ 316", "Bilgisayar Ağları", "Mühendislik B-205", "Dr. C. Şahin"),
    row("Çarşamba", 3, 3, T, "11:00 - 11:50", "BMÜ 214", "Algoritma Analizi", "Mühendislik B-201", "Dr. A. Yılmaz"),
    row("Çarşamba", 3, 4, T, "13:00 - 13:50", "SOS 101", "Sosyal Seçmeli", "İİBF C-10", "Dr. Z. Polat"),
    row("Çarşamba", 3, 5, L, "14:00 - 16:50", "BMÜ 210L", "Veri Yapıları LAB", "Bilgisayar LAB-1", "Arş. Gör. B. Koç"),

    row("Perşembe", 4, 1, T, "09:00 - 09:50", "YZM 307", "Mobil Programlama", "Teknoloji C-105", "Dr. Öğr. Üyesi Demo"),
    row("Perşembe", 4, 2, T, "10:00 - 10:50", "YZM 308", "Yazılım Kalitesi ve Test", "Teknoloji C-105", "Dr. Öğr. Üyesi Demo"),
    row("Perşembe", 4, 3, T, "11:00 - 11:50", "YZM 220", "İnsan Bilgisayar Etkileşimi", "Mühendislik B-203", "Dr. M. Kaya"),
    row("Perşembe", 4, 4, L, "13:00 - 15:50", "YZM 215L", "Web Programlama LAB", "Bilgisayar LAB-2", "Arş. Gör. T. Yurt"),

    row("Cuma", 5, 1, T, "09:00 - 09:50", "YZM 302", "Yazılım Proje Yönetimi", "Mühendislik B-201", "Prof. Dr. H. Öztürk"),
    row("Cuma", 5, 2, T, "10:00 - 10:50", "YD 201", "Mesleki İngilizce", "YDYO D-12", "Öğr. Gör. S. Arslan"),
    row("Cuma", 5, 3, T, "11:00 - 11:50", "YZM 320", "Staj Semineri I", "Mühendislik B-105", "Dr. C. Şahin"),
    row("Cuma", 5, 4, T, "13:00 - 13:50", "SEC 001", "Üniversite Seçmeli", "Kampüs Ortak K-08", "Dr. Z. Polat"),
    row("Cuma", 5, 5, T, "14:00 - 14:50", "YZM 325", "Yapay Zeka Giriş", "Kampüs Ortak K-12", "Dr. M. Kaya"),
    row("Cuma", 5, 6, L, "15:00 - 16:50", "YZM 210L2", "Veri Yapıları LAB II", "Kampüs Ortak K-14", "Arş. Gör. B. Koç"),

    row("Cumartesi", 6, 1, T, "10:00 - 10:50", "YZM 399", "Proje sunumu (isteğe bağlı)", "Kampüs Ortak K-20", "Prof. Dr. H. Öztürk"),
  ];
}

const SEED_INSTRUCTORS = [
  "Dr. A. Yılmaz",
  "Dr. M. Kaya",
  "Dr. E. Demir",
  "Dr. C. Şahin",
  "Prof. Dr. H. Öztürk",
  "Öğr. Gör. S. Arslan",
  "Arş. Gör. B. Koç",
  "Dr. Z. Polat",
];

function campusKRoom(programClassId, sortOrder) {
  const idx = (Math.imul(Number(programClassId) || 1, 11) + Number(sortOrder) * 3) % 35;
  return `Kampüs Ortak K-${String(idx + 1).padStart(2, "0")}`;
}

function pickInstructor(programClassId, sortOrder) {
  return SEED_INSTRUCTORS[(Number(programClassId) + Number(sortOrder)) % SEED_INSTRUCTORS.length];
}

/** Tüm bölüm/sınıflar için şablon haftalık program (Yazılım Müh. 2. sınıf ayrıca detaylı doldurulur). */
function genericWeekEntries(programClassId, deptName, classYear) {
  const T = "THEORY";
  const L = "LAB";
  const short = String(deptName || "Bölüm").slice(0, 42);
  const codeBase = `B${programClassId}Y${classYear}`;
  const row = (
    dayOfWeek,
    weekdayIndex,
    sortOrder,
    lessonKind,
    timeSlot,
    courseCode,
    courseName,
    classroom,
    instructor
  ) => ({
    programClassId,
    dayOfWeek,
    weekdayIndex,
    sortOrder,
    lessonKind,
    timeSlot,
    courseCode,
    courseName,
    classroom,
    instructor,
  });

  const ins = (so) => pickInstructor(programClassId, so);
  const room = (so) => campusKRoom(programClassId, so);

  return [
    row("Pazartesi", 1, 1, T, "09:00 - 09:50", `${codeBase}01`, `${short} — Mesleki temel I`, room(1), ins(1)),
    row("Pazartesi", 1, 2, T, "10:00 - 10:50", `${codeBase}02`, `${short} — Mesleki temel II`, room(2), ins(2)),
    row("Pazartesi", 1, 3, T, "11:00 - 11:50", `${codeBase}03`, "Üniversite seçmeli / genel kültür", room(3), ins(3)),
    row("Pazartesi", 1, 4, T, "13:00 - 13:50", `${codeBase}04`, "Yabancı dil / iletişim", room(4), ins(4)),
    row("Pazartesi", 1, 5, T, "14:00 - 14:50", `${codeBase}05`, `${short} — ödev saati`, room(5), ins(5)),
    row("Pazartesi", 1, 6, L, "15:00 - 16:50", `${codeBase}06`, "Uygulama atölyesi I", room(6), ins(6)),

    row("Salı", 2, 1, T, "09:00 - 09:50", `${codeBase}07`, `${short} — Uygulama I`, room(7), ins(7)),
    row("Salı", 2, 2, T, "10:00 - 10:50", `${codeBase}08`, `${short} — Uygulama II`, room(8), ins(8)),
    row("Salı", 2, 3, T, "11:00 - 11:50", `${codeBase}09`, "Alan seçmeli", room(9), ins(9)),
    row("Salı", 2, 4, T, "13:00 - 13:50", `${codeBase}10`, "Mesleki İngilizce", room(10), ins(10)),
    row("Salı", 2, 5, L, "14:00 - 16:50", `${codeBase}11`, "Laboratuvar / atölye uygulaması", room(11), ins(11)),

    row("Çarşamba", 3, 1, T, "09:00 - 09:50", `${codeBase}12`, `${short} — Anlatım dersi`, room(12), ins(12)),
    row("Çarşamba", 3, 2, T, "10:00 - 10:50", `${codeBase}13`, "Staj / proje hazırlık", room(13), ins(13)),
    row("Çarşamba", 3, 3, T, "11:00 - 11:50", `${codeBase}14`, "Mesleki etik ve toplum", room(14), ins(14)),
    row("Çarşamba", 3, 4, T, "13:00 - 13:50", `${codeBase}15`, `${short} — vaka çalışması`, room(15), ins(15)),
    row("Çarşamba", 3, 5, T, "14:00 - 15:40", `${codeBase}16`, "Araştırma yöntemleri", room(16), ins(16)),

    row("Perşembe", 4, 1, T, "09:00 - 09:50", `${codeBase}17`, `${short} — ${classYear}. sınıf derinleştirme`, room(17), ins(17)),
    row("Perşembe", 4, 2, T, "10:00 - 10:50", `${codeBase}18`, "Seçmeli ders", room(18), ins(18)),
    row("Perşembe", 4, 3, T, "11:00 - 11:50", `${codeBase}19`, "Sosyal seçmeli", room(19), ins(19)),
    row("Perşembe", 4, 4, T, "13:00 - 13:50", `${codeBase}20`, "Sunum becerileri", room(20), ins(20)),
    row("Perşembe", 4, 5, L, "14:00 - 16:50", `${codeBase}21`, "Laboratuvar II", room(21), ins(21)),

    row("Cuma", 5, 1, T, "09:00 - 09:50", `${codeBase}22`, `${short} — özet / değerlendirme`, room(22), ins(22)),
    row("Cuma", 5, 2, T, "10:00 - 10:50", `${codeBase}23`, "Kütüphane araştırma saati", room(23), ins(23)),
    row("Cuma", 5, 3, T, "11:00 - 11:50", `${codeBase}24`, "Kulüp / kariyer semineri", room(24), ins(24)),
    row("Cuma", 5, 4, T, "13:00 - 13:50", `${codeBase}25`, `${short} — sınav hazırlık`, room(25), ins(25)),
    row("Cuma", 5, 5, T, "14:00 - 14:50", `${codeBase}26`, "Mentorluk oturumu", room(26), ins(26)),
  ];
}

async function ensureAllProgramClassesSchedulePlaceholders() {
  const pcs = await prisma.programClass.findMany({
    include: { department: true },
    orderBy: [{ id: "asc" }],
  });
  let created = 0;
  for (const pc of pcs) {
    const isYazilimY2 = pc.department.name === "Yazılım Mühendisliği" && pc.classYear === 2;
    if (isYazilimY2) continue;
    const c = await prisma.courseScheduleEntry.count({ where: { programClassId: pc.id } });
    if (c > 0) continue;
    await prisma.courseScheduleEntry.createMany({
      data: genericWeekEntries(pc.id, pc.department.name, pc.classYear),
    });
    created += 1;
  }
  console.log(
    `Seed: örnek ders programı — ${created} sınıfa şablon eklendi (mevcut kaydı olanlar atlandı; Yazılım Müh. 2 ayrı doldurulur).`
  );
}

async function ensureYazilim2FullWeekDemo(programClassId) {
  if (!programClassId) return;
  const sample = await prisma.courseScheduleEntry.findFirst({
    where: { programClassId },
    select: { courseCode: true },
  });
  const count = await prisma.courseScheduleEntry.count({ where: { programClassId } });
  const needsRefresh = count < 24 || !sample || sample.courseCode == null;
  if (!needsRefresh) return;
  await prisma.courseScheduleEntry.deleteMany({ where: { programClassId } });
  await prisma.courseScheduleEntry.createMany({ data: yazilimYear2WeekEntries(programClassId) });
  console.log("Seed: Yazılım Müh. 2. sınıf örnek haftalık program güncellendi.");
}

const TARGET_STUDENT_COUNT = 1001;

function bulkStudentPassword(i) {
  return studentPassword(i);
}

const TR_STU_FIRST = [
  "Ahmet", "Ayşe", "Mehmet", "Zeynep", "Ali", "Elif", "Mustafa", "Fatma", "Emre", "Selin",
  "Burak", "Deniz", "Cem", "Gizem", "Hakan", "İpek", "Kaan", "Lale", "Murat", "Nihan",
  "Onur", "Pelin", "Rıza", "Seda", "Tolga", "Umut", "Vildan", "Yasin", "Zehra", "Alp",
  "Berna", "Cihan", "Derya", "Efe", "Fulya", "Gökhan", "Hülya", "İlker", "Jale", "Koray",
];
const TR_STU_LAST = [
  "Yılmaz", "Kaya", "Demir", "Çelik", "Şahin", "Yıldız", "Aydın", "Öztürk", "Arslan", "Doğan",
  "Kılıç", "Aslan", "Çetin", "Kara", "Koç", "Kurt", "Özdemir", "Aksoy", "Polat", "Erdoğan",
  "Güneş", "Bulut", "Tekin", "Acar", "Vural", "Turan", "Soylu", "Mutlu", "Nalbant", "Orhan",
];
const INTL_STU_FIRST = [
  "James", "Emily", "Michael", "Sarah", "David", "Lisa", "Robert", "Anna", "Thomas", "Maria",
  "John", "Laura", "Daniel", "Sophie", "William", "Olivia", "Henry", "Emma", "Noah", "Charlotte",
];
const INTL_STU_LAST = [
  "Smith", "Johnson", "Williams", "Brown", "Jones", "Garcia", "Miller", "Davis", "Wilson", "Moore",
  "Taylor", "Anderson", "Thomas", "Jackson", "White", "Harris", "Martin", "Thompson", "Young", "King",
];

function buildUniqueStudentNames(count) {
  const seen = new Set();
  const out = [];
  let salt = 0;
  while (out.length < count) {
    const idx = out.length;
    const useIntl = idx % 5 === 0;
    const first = useIntl
      ? INTL_STU_FIRST[(idx * 3 + salt) % INTL_STU_FIRST.length]
      : TR_STU_FIRST[(idx * 7 + salt) % TR_STU_FIRST.length];
    const last = useIntl
      ? INTL_STU_LAST[(idx * 11 + salt) % INTL_STU_LAST.length]
      : TR_STU_LAST[(idx * 13 + salt) % TR_STU_LAST.length];
    const candidate = `${first} ${last}`;
    if (seen.has(candidate)) {
      salt += 1;
      continue;
    }
    seen.add(candidate);
    out.push(candidate);
  }
  return out;
}

/** Tam 1001 öğrenci — program sınıflarına dengeli dağıtım (MYO yalnızca 1–2. sınıf). */
async function ensureThousandBulkStudentsDistributed() {
  const classes = await prisma.programClass.findMany({
    select: { id: true },
    orderBy: { id: "asc" },
  });
  if (classes.length === 0) {
    console.log("Seed: programClass yok, toplu öğrenci oluşturulamadı.");
    return;
  }

  const targetTotal = TARGET_STUDENT_COUNT;
  const names = buildUniqueStudentNames(targetTotal);
  const rounds = 4;

  const bulkStudents = await prisma.user.findMany({
    where: { email: { endsWith: "@bulk.hku.local" } },
    select: { id: true, email: true },
    orderBy: { id: "asc" },
  });

  for (let i = 1; i <= targetTotal; i += 1) {
    const classIndex = (i - 1) % classes.length;
    const pc = classes[classIndex];
    const email = `ogr${String(i).padStart(4, "0")}@bulk.hku.local`;
    const pass = bulkStudentPassword(i);
    const hash = await bcrypt.hash(pass, rounds);
    const existing = bulkStudents.find((s) => s.email === email);
    if (existing) {
      await prisma.user.update({
        where: { id: existing.id },
        data: {
          name: names[i - 1],
          programClassId: pc.id,
          password: hash,
          studentNumber: `HKU-${String(i).padStart(6, "0")}`,
          role: "STUDENT",
        },
      });
    } else {
      await prisma.user.create({
        data: {
          name: names[i - 1],
          email,
          studentNumber: `HKU-${String(i).padStart(6, "0")}`,
          password: hash,
          role: "STUDENT",
          programClassId: pc.id,
        },
      });
    }
  }

  const extra = await prisma.user.findMany({
    where: {
      email: { endsWith: "@bulk.hku.local" },
      NOT: {
        email: {
          in: Array.from({ length: targetTotal }, (_, k) => `ogr${String(k + 1).padStart(4, "0")}@bulk.hku.local`),
        },
      },
    },
    select: { id: true },
  });
  if (extra.length) {
    await prisma.user.deleteMany({ where: { id: { in: extra.map((x) => x.id) } } });
    console.log(`Seed: ${extra.length} fazla bulk öğrenci kaydı silindi (hedef ${targetTotal}).`);
  }

  console.log(
    `Seed OK: ${targetTotal} öğrenci (${classes.length} sınıfa dengeli). Örnek: ogr0001@bulk.hku.local / ${bulkStudentPassword(1)}`
  );
}

async function ensureCampusGuides() {
  const c = await prisma.campusGuide.count();
  if (c > 0) return;
  await prisma.campusGuide.createMany({
    data: [
      {
        title: "Kampüse genel bakış",
        content:
          "Hasan Kalyoncu Üniversitesi kampüsünde derslikler, kütüphane, yemekhane ve sosyal alanlara yönlendirmeler bu uygulama üzerinden takip edilebilir. Acil durumda 112; kampüs içi yönlendirme için yönetim duyurularını izleyin.",
        sortOrder: 0,
      },
      {
        title: "Ulaşım",
        content:
          "Kampüs Gaziantep’te yer alır. Toplu taşıma ve otopark düzeni dönemsel güncellenebilir. Harita sekmesinden dış harita uygulaması ile yol tarifi açabilirsiniz.",
        sortOrder: 10,
      },
      {
        title: "Erişilebilirlik",
        content:
          "Engelsiz erişim talepleri için öğrenci işleri ve ilgili birimlerle iletişime geçin. Bina girişleri hakkında güncel bilgi yönetici tarafından kampüs rehberinde paylaşılır.",
        sortOrder: 20,
      },
    ],
  });
}

async function ensureSampleMenusIfEmpty() {
  const c = await prisma.campusDailyMenu.count();
  if (c > 0) return;
  const key = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const [y, m, d] = key.split("-").map(Number);
  const menuDate = new Date(Date.UTC(y, m - 1, d, 12, 0, 0, 0));
  await prisma.campusDailyMenu.create({
    data: {
      menuDate,
      content:
        "Öğle: Mercimek çorbası, tavuk pilav, cacık, mevsim salata, meyve\nAkşam: Ezogelin çorbası, ızgara köfte, makarna, yoğurt",
    },
  });
  console.log(`Seed: örnek yemek menüsü (${key}, İstanbul tarihi).`);
}

/** Tabloda eski günler olsa bile bugün (İstanbul) için kayıt yoksa örnek menü ekler — Yemek sekmesi boş kalmasın. */
async function ensureIstanbulTodayMenuSample() {
  const key = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const [y, m, d] = key.split("-").map(Number);
  const menuDate = new Date(Date.UTC(y, m - 1, d, 12, 0, 0, 0));
  const existing = await prisma.campusDailyMenu.findUnique({ where: { menuDate } });
  if (existing) return;
  await prisma.campusDailyMenu.create({
    data: {
      menuDate,
      content:
        "Öğle: Mercimek çorbası, tavuk pilav, cacık, mevsim salata, meyve\nAkşam: Ezogelin çorbası, ızgara köfte, makarna, yoğurt",
    },
  });
  console.log(`Seed: bugün için örnek yemek menüsü eklendi (${key}, İstanbul).`);
}

async function seedHkuCatalogIfEmpty() {
  const count = await prisma.faculty.count();
  if (count > 0) {
    return;
  }

  for (const f of HKU_FACULTIES) {
    await prisma.faculty.create({
      data: {
        name: f.name,
        sortOrder: f.sortOrder,
        departments: {
          create: f.departments.map((name) => ({
            name,
            programDurationYears: f.years,
            programClasses: {
              create: programClassCreates(f.years),
            },
          })),
        },
      },
    });
  }

  console.log("Seed OK: HKÜ fakülte / bölüm / sınıf yapısı.");
}

async function ensureClassroomsLinkedToDepartments() {
  await ensureDepartmentClassrooms(prisma);
  const n = await prisma.classroom.count({ where: { departmentId: { not: null } } });
  if (n > 0) {
    console.log(`Seed OK: ${n} bölüme bağlı derslik / lab kaydı (her bölüm için örnek).`);
  }
}

async function migrateLegacyAnnouncementsSchoolWide() {
  const legacy = await prisma.announcement.findMany({
    where: { audiences: { none: {} } },
    select: { id: true },
  });
  if (!legacy.length) return;
  await prisma.announcement.updateMany({
    where: { id: { in: legacy.map((x) => x.id) } },
    data: { audienceScope: "SCHOOL" },
  });
  console.log(`Seed: ${legacy.length} eski duyuru okul geneli (SCHOOL) olarak işaretlendi.`);
}

async function ensureDemoAnnouncementsAndEvents(adminUserId) {
  const annCount = await prisma.announcement.count();
  if (annCount < 6) {
    const now = Date.now();
    const annData = [
      {
        title: "Bahar Şenliği Haftası Başladı",
        content: "Kampüs meydanındaki etkinlik alanında kulüp stantları ve atölyeler hafta boyunca açık.",
        category: "Kampüs",
        audienceScope: "SCHOOL",
        date: new Date(now - 2 * 24 * 60 * 60 * 1000),
        authorId: adminUserId,
      },
      {
        title: "Kütüphane Çalışma Saatleri Güncellendi",
        content: "Final haftası boyunca kütüphane 08:00 - 23:00 saatleri arasında hizmet verecek.",
        category: "Akademik",
        audienceScope: "SCHOOL",
        date: new Date(now - 24 * 60 * 60 * 1000),
        authorId: adminUserId,
      },
      {
        title: "Wi-Fi Altyapı İyileştirmesi",
        content: "Mühendislik ve İİBF binalarında kablosuz ağ kapasitesi artırıldı; bağlantı kesintileri azaldı.",
        category: "BT",
        audienceScope: "SCHOOL",
        date: new Date(now - 6 * 60 * 60 * 1000),
        authorId: adminUserId,
      },
      {
        title: "Yemekhane Menü Sistemi Aktif",
        content: "Günlük menüler artık uygulamadaki Yemek sekmesinden takip edilebilir.",
        category: "Duyuru",
        audienceScope: "SCHOOL",
        date: new Date(now - 2 * 60 * 60 * 1000),
        authorId: adminUserId,
      },
    ];
    await prisma.announcement.createMany({ data: annData });
  }

  const eventCount = await prisma.event.count();
  if (eventCount < 6) {
    const day = 24 * 60 * 60 * 1000;
    const now = Date.now();
    const eventData = [
      {
        title: "Kariyer Günleri - Teknoloji Oturumu",
        content: "Sektör temsilcileriyle networking ve kısa mülakat etkinliği.",
        location: "Konferans Salonu",
        category: "Kariyer",
        date: new Date(now + day),
        authorId: adminUserId,
      },
      {
        title: "Yapay Zeka Semineri",
        content: "Uygulamalı üretken yapay zeka araçları ve proje fikirleri konuşulacak.",
        location: "Mühendislik B-201",
        category: "Seminer",
        date: new Date(now + 2 * day),
        authorId: adminUserId,
      },
      {
        title: "Kulüpler Tanıtım Buluşması",
        content: "Öğrenci kulüpleri yeni dönem üyelik ve proje planlarını tanıtıyor.",
        location: "Kampüs Meydanı",
        category: "Öğrenci Yaşamı",
        date: new Date(now + 3 * day),
        authorId: adminUserId,
      },
      {
        title: "Bitirme Projesi Sunum Provası",
        content: "Sunum teknikleri, demo akışı ve jüri sorularına hazırlık.",
        location: "Teknoloji C-105",
        category: "Akademik",
        date: new Date(now + 4 * day),
        authorId: adminUserId,
      },
    ];
    await prisma.event.createMany({ data: eventData });
  }
}

async function main() {
  assertPrismaClientSynced();

  const adminHash = await bcrypt.hash(demoAdminPassword(), 10);
  const facultyHash = await bcrypt.hash(demoFacultyPassword(), 10);
  const studentHash = await bcrypt.hash(demoStudentPassword(), 10);

  await prisma.user.upsert({
    where: { email: "admin@smartcampus.local" },
    update: {
      password: adminHash,
      role: "ADMIN",
      name: "System Admin",
    },
    create: {
      name: "System Admin",
      email: "admin@smartcampus.local",
      password: adminHash,
      role: "ADMIN",
    },
  });

  await prisma.user.upsert({
    where: { email: "faculty@smartcampus.local" },
    update: {
      password: facultyHash,
      role: "FACULTY",
      name: "Demo Faculty",
    },
    create: {
      name: "Demo Faculty",
      email: "faculty@smartcampus.local",
      password: facultyHash,
      role: "FACULTY",
    },
  });

  const extraFaculty = [
    { name: "Dr. Merve Yıldız", email: "faculty2@smartcampus.local" },
    { name: "Dr. Emre Aksoy", email: "faculty3@smartcampus.local" },
    { name: "Dr. Selin Çetin", email: "faculty4@smartcampus.local" },
  ];
  for (const f of extraFaculty) {
    const pass = facultyPasswordFromEmail(f.email);
    const hash = await bcrypt.hash(pass, 10);
    await prisma.user.upsert({
      where: { email: f.email },
      update: {
        password: hash,
        role: "FACULTY",
        name: f.name,
      },
      create: {
        name: f.name,
        email: f.email,
        password: hash,
        role: "FACULTY",
      },
    });
  }

  await seedHkuCatalogIfEmpty();
  await ensureClassroomsLinkedToDepartments();
  await ensureCampusGuides();
  await ensureSampleMenusIfEmpty();
  await ensureIstanbulTodayMenuSample();

  const yazilimPc = await prisma.programClass.findFirst({
    where: {
      classYear: 2,
      department: { name: "Yazılım Mühendisliği" },
    },
  });

  const demoFaculty = await prisma.user.findUnique({
    where: { email: "faculty@smartcampus.local" },
    select: { id: true },
  });

  await prisma.user.upsert({
    where: { email: "student@smartcampus.local" },
    update: {
      password: studentHash,
      role: "STUDENT",
      name: "Emre Kaya",
      studentNumber: "HKU-DEMO-1",
      programClassId: yazilimPc?.id ?? null,
      advisorUserId: demoFaculty?.id ?? null,
    },
    create: {
      name: "Emre Kaya",
      email: "student@smartcampus.local",
      password: studentHash,
      role: "STUDENT",
      studentNumber: "HKU-DEMO-1",
      programClassId: yazilimPc?.id ?? null,
      advisorUserId: demoFaculty?.id ?? null,
    },
  });

  await ensureAllProgramClassesSchedulePlaceholders();
  await ensureYazilim2FullWeekDemo(yazilimPc?.id ?? null);
  await ensureThousandBulkStudentsDistributed();
  await ensureFacultyPoolsAndSchedules(prisma);
  await ensureFacultyUniqueNames(prisma);
  await ensureDenseCampusClassrooms(prisma);
  await ensureEveryFacultyWeeklySchedule(prisma);
  await ensureDemoNotifications(prisma);
  const admin = await prisma.user.findUnique({ where: { email: "admin@smartcampus.local" }, select: { id: true } });
  if (admin?.id) {
    await ensureDemoAnnouncementsAndEvents(admin.id);
    await migrateLegacyAnnouncementsSchoolWide();
  }

  console.log(`Seed OK: admin@smartcampus.local / ${demoAdminPassword()}`);
  console.log(`Seed OK: faculty@smartcampus.local / ${demoFacultyPassword()}`);
  console.log("Seed OK: fpool-*@fac.hku.local — her e-posta için benzersiz şifre (export-accounts CSV)");
  console.log(`Seed OK: student@smartcampus.local / ${demoStudentPassword()} (Yazılım Müh. 2. sınıf)`);
  console.log(`Seed OK: ogr0001@bulk.hku.local / ${studentPassword(1)}`);
  console.log(
    "Seed OK: Tüm fakülte/bölüm/sınıflar için CourseScheduleEntry örnekleri; yönetici ve akademisyen API ile günceller."
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

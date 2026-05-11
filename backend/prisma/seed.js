/* eslint-disable no-console */
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const bcrypt = require("bcrypt");
const { PrismaClient } = require("@prisma/client");
const { ensureDepartmentClassrooms } = require("../utils/ensureDepartmentClassrooms");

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
    departments: ["Havacılık ve Uzay Mühendisliği", "Havacılık Yönetimi"],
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
    departments: [
      "Dijital Oyun Tasarımı",
      "Görsel İletişim Tasarımı",
      "Radyo, Televizyon ve Sinema",
    ],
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
    row("Cuma", 5, 4, T, "13:00 - 14:50", "SEC 001", "Üniversite Seçmeli", "Kütüphane Seminer", "Dr. Genel"),
  ];
}

/** Tüm bölüm/sınıflar için şablon haftalık program (Yazılım Müh. 2. sınıf ayrıca detaylı doldurulur). */
function genericWeekEntries(programClassId, deptName, classYear) {
  const T = "THEORY";
  const L = "LAB";
  const short = String(deptName || "Bölüm").slice(0, 42);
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
    instructor: instructor || "Akademik personel",
  });

  return [
    row("Pazartesi", 1, 1, T, "09:00 - 09:50", null, `${short} — Mesleki temel I`, "Derslik A-101", null),
    row("Pazartesi", 1, 2, T, "10:00 - 10:50", null, `${short} — Mesleki temel II`, "Derslik A-101", null),
    row("Pazartesi", 1, 3, T, "11:00 - 11:50", null, "Üniversite seçmeli / genel kültür", "Amfi-2", null),
    row("Pazartesi", 1, 4, T, "13:00 - 13:50", null, "Yabancı dil / iletişim", "YDYO-01", null),

    row("Salı", 2, 1, T, "09:00 - 09:50", null, `${short} — Uygulama I`, "Derslik B-102", null),
    row("Salı", 2, 2, T, "10:00 - 10:50", null, `${short} — Uygulama II`, "Derslik B-102", null),
    row("Salı", 2, 3, T, "11:00 - 11:50", null, "Alan seçmeli", "Derslik B-105", null),
    row("Salı", 2, 4, L, "13:00 - 15:50", null, "Laboratuvar / atölye uygulaması", "LAB-1", null),

    row("Çarşamba", 3, 1, T, "09:00 - 09:50", null, `${short} — Anlatım dersi`, "Derslik C-201", null),
    row("Çarşamba", 3, 2, T, "10:00 - 10:50", null, "Staj / proje hazırlık", "Bölüm ofisi", null),
    row("Çarşamba", 3, 3, T, "11:00 - 11:50", null, "Mesleki etik ve toplum", "Amfi-1", null),

    row("Perşembe", 4, 1, T, "09:00 - 09:50", null, `${short} — ${classYear}. sınıf derinleştirme`, "Derslik A-101", null),
    row("Perşembe", 4, 2, T, "10:00 - 10:50", null, "Seçmeli ders", "Derslik C-202", null),
    row("Perşembe", 4, 3, T, "11:00 - 11:50", null, "Sosyal seçmeli", "Seminer salonu", null),

    row("Cuma", 5, 1, T, "09:00 - 09:50", null, `${short} — özet / değerlendirme`, "Derslik A-101", null),
    row("Cuma", 5, 2, T, "10:00 - 10:50", null, "Kütüphane araştırma saati", "Kütüphane", null),
    row("Cuma", 5, 3, T, "11:00 - 11:50", null, "Kulüp / kariyer semineri (örnek)", "Konferans salonu", null),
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
  const needsRefresh = count < 18 || !sample || sample.courseCode == null;
  if (!needsRefresh) return;
  await prisma.courseScheduleEntry.deleteMany({ where: { programClassId } });
  await prisma.courseScheduleEntry.createMany({ data: yazilimYear2WeekEntries(programClassId) });
  console.log("Seed: Yazılım Müh. 2. sınıf örnek haftalık program güncellendi.");
}

function bulkStudentPassword(i) {
  return `Stu${String(i).padStart(4, "0")}!HKU`;
}

/** 1000 demo öğrenci: e-posta + benzersiz şifre + studentNumber; sınıflar tüm programlara dağıtılır. */
async function ensureThousandBulkStudentsDistributed() {
  const existing = await prisma.user.count({
    where: { email: { endsWith: "@bulk.hku.local" } },
  });
  if (existing >= 1000) {
    // Eski kurulumlarda tüm öğrencilere aynı şifre atanmış olabilir.
    // Bu adım her öğrenciye benzersiz şifre uygular.
    const students = await prisma.user.findMany({
      where: { email: { endsWith: "@bulk.hku.local" } },
      select: { id: true, email: true },
      orderBy: { id: "asc" },
      take: 1000,
    });
    const rounds = 8;
    for (const s of students) {
      const m = String(s.email).match(/^ogr(\d{4})@bulk\.hku\.local$/i);
      if (!m) continue;
      const i = Number(m[1]);
      const pass = bulkStudentPassword(i);
      const hash = await bcrypt.hash(pass, rounds);
      await prisma.user.update({
        where: { id: s.id },
        data: { password: hash },
      });
    }
    console.log(
      `Seed: Toplu demo öğrenciler için benzersiz şifreler güncellendi (${students.length}). Örnek: ogr0001@bulk.hku.local / ${bulkStudentPassword(
        1
      )}`
    );
    return;
  }

  const classes = await prisma.programClass.findMany({
    select: { id: true },
    orderBy: { id: "asc" },
  });
  if (classes.length === 0) {
    console.log("Seed: programClass yok, toplu öğrenci oluşturulamadı.");
    return;
  }

  const rounds = 8;
  const chunkSize = 250;
  const startFrom = existing + 1;
  for (let start = startFrom; start <= 1000; start += chunkSize) {
    const slice = [];
    const end = Math.min(start + chunkSize - 1, 1000);
    for (let i = start; i <= end; i += 1) {
      const pc = classes[(i - 1) % classes.length];
      const pass = bulkStudentPassword(i);
      const hash = await bcrypt.hash(pass, rounds);
      slice.push({
        name: `Demo Öğrenci ${i}`,
        email: `ogr${String(i).padStart(4, "0")}@bulk.hku.local`,
        studentNumber: `HKU-${String(i).padStart(6, "0")}`,
        password: hash,
        role: "STUDENT",
        programClassId: pc.id,
      });
    }
    await prisma.user.createMany({ data: slice });
  }
  console.log(
    `Seed OK: toplu demo öğrenciler User tablosunda (${classes.length} programa dağıtıldı). Giriş örnek: ogr0001@bulk.hku.local veya HKU-000001, şifre ${bulkStudentPassword(
      1
    )}`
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

async function ensureDemoAnnouncementsAndEvents(adminUserId) {
  const annCount = await prisma.announcement.count();
  if (annCount < 6) {
    const now = Date.now();
    const annData = [
      {
        title: "Bahar Şenliği Haftası Başladı",
        content: "Kampüs meydanındaki etkinlik alanında kulüp stantları ve atölyeler hafta boyunca açık.",
        category: "Kampüs",
        date: new Date(now - 2 * 24 * 60 * 60 * 1000),
        authorId: adminUserId,
      },
      {
        title: "Kütüphane Çalışma Saatleri Güncellendi",
        content: "Final haftası boyunca kütüphane 08:00 - 23:00 saatleri arasında hizmet verecek.",
        category: "Akademik",
        date: new Date(now - 24 * 60 * 60 * 1000),
        authorId: adminUserId,
      },
      {
        title: "Wi-Fi Altyapı İyileştirmesi",
        content: "Mühendislik ve İİBF binalarında kablosuz ağ kapasitesi artırıldı; bağlantı kesintileri azaldı.",
        category: "BT",
        date: new Date(now - 6 * 60 * 60 * 1000),
        authorId: adminUserId,
      },
      {
        title: "Yemekhane Menü Sistemi Aktif",
        content: "Günlük menüler artık uygulamadaki Yemek sekmesinden takip edilebilir.",
        category: "Duyuru",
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

async function ensureFacultyInstructorSamples() {
  const demoFacultyNames = [
    "Demo Faculty",
    "Dr. Merve Yıldız",
    "Dr. Emre Aksoy",
    "Dr. Selin Çetin",
  ];
  const targetRows = await prisma.courseScheduleEntry.findMany({
    where: {
      OR: [{ instructor: "Akademik personel" }, { instructor: "-" }],
    },
    orderBy: [{ programClassId: "asc" }, { weekdayIndex: "asc" }, { sortOrder: "asc" }, { id: "asc" }],
    take: 40,
    select: { id: true },
  });
  if (!targetRows.length) return;
  for (let i = 0; i < targetRows.length; i += 1) {
    const r = targetRows[i];
    await prisma.courseScheduleEntry.update({
      where: { id: r.id },
      data: { instructor: demoFacultyNames[i % demoFacultyNames.length] },
    });
  }
}

async function main() {
  assertPrismaClientSynced();

  const adminHash = await bcrypt.hash("Admin123!", 10);
  const facultyHash = await bcrypt.hash("Faculty123!", 10);
  const studentHash = await bcrypt.hash("Student123!", 10);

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
    await prisma.user.upsert({
      where: { email: f.email },
      update: {
        password: facultyHash,
        role: "FACULTY",
        name: f.name,
      },
      create: {
        name: f.name,
        email: f.email,
        password: facultyHash,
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
      name: "Demo Öğrenci",
      studentNumber: "HKU-DEMO-1",
      programClassId: yazilimPc?.id ?? null,
      advisorUserId: demoFaculty?.id ?? null,
    },
    create: {
      name: "Demo Öğrenci",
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
  await ensureFacultyInstructorSamples();
  await ensureThousandBulkStudentsDistributed();
  const admin = await prisma.user.findUnique({ where: { email: "admin@smartcampus.local" }, select: { id: true } });
  if (admin?.id) {
    await ensureDemoAnnouncementsAndEvents(admin.id);
  }

  console.log("Seed OK: admin@smartcampus.local / Admin123!");
  console.log("Seed OK: faculty@smartcampus.local / Faculty123!");
  console.log("Seed OK: faculty2@smartcampus.local / Faculty123!");
  console.log("Seed OK: faculty3@smartcampus.local / Faculty123!");
  console.log("Seed OK: faculty4@smartcampus.local / Faculty123!");
  console.log("Seed OK: student@smartcampus.local / Student123! (Yazılım Mühendisliği 2. sınıf)");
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

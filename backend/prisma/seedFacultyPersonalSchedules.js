/* eslint-disable no-console */
/**
 * Tüm FACULTY kullanıcılarına instructorUserId ile bağlı haftalık ders programı.
 * fac0001@, faculty2@, fpool-* ve demo hesaplar dahil.
 */
const WEEK_DAYS = [
  { dayOfWeek: "Pazartesi", weekdayIndex: 1 },
  { dayOfWeek: "Salı", weekdayIndex: 2 },
  { dayOfWeek: "Çarşamba", weekdayIndex: 3 },
  { dayOfWeek: "Perşembe", weekdayIndex: 4 },
  { dayOfWeek: "Cuma", weekdayIndex: 5 },
];

const TIME_SLOTS = [
  "09:00 - 09:50",
  "10:00 - 10:50",
  "11:00 - 11:50",
  "13:00 - 13:50",
  "14:00 - 14:50",
  "15:00 - 15:50",
];

const COURSE_TOPICS = [
  "Mesleki temel ders",
  "Uygulamalı anlatım",
  "Laboratuvar uygulaması",
  "Seçmeli ders",
  "Proje / staj rehberliği",
  "Sınav hazırlık oturumu",
  "Araştırma yöntemleri",
  "Seminer",
];

const MIN_ENTRIES_PER_FACULTY = 15;

function campusKRoom(userId, sortOrder) {
  const idx = (Math.imul(userId, 13) + sortOrder * 5) % 35;
  return `Kampüs Ortak K-${String(idx + 1).padStart(2, "0")}`;
}

async function resolveFacultyContext(prisma, user) {
  let department = user.department;
  if (!department?.id) {
    const faculties = await prisma.faculty.findMany({ orderBy: { id: "asc" } });
    const fac = faculties[user.id % faculties.length];
    if (!fac) return null;
    department = await prisma.department.findFirst({
      where: { facultyId: fac.id },
      orderBy: { id: "asc" },
      include: { faculty: true },
    });
    if (department?.id) {
      await prisma.user.update({
        where: { id: user.id },
        data: { departmentId: department.id },
      });
    }
  }
  if (!department?.id) return null;

  const programClasses = await prisma.programClass.findMany({
    where: { departmentId: department.id },
    orderBy: [{ classYear: "asc" }, { id: "asc" }],
  });
  if (!programClasses.length) return null;

  return {
    department,
    faculty: department.faculty,
    programClasses,
  };
}

async function ensureEveryFacultyWeeklySchedule(prisma) {
  const facultyUsers = await prisma.user.findMany({
    where: { role: "FACULTY" },
    include: { department: { include: { faculty: true } } },
    orderBy: { id: "asc" },
  });

  let usersFilled = 0;
  let rowsCreated = 0;

  for (const user of facultyUsers) {
    const existing = await prisma.courseScheduleEntry.count({
      where: { instructorUserId: user.id, cancelledAt: null },
    });
    if (existing >= MIN_ENTRIES_PER_FACULTY) continue;

    const ctx = await resolveFacultyContext(prisma, user);
    if (!ctx) continue;

    const { department, faculty, programClasses } = ctx;
    const facName = faculty?.name || "Fakülte";
    const deptName = department.name;
    const deptCode = deptName.replace(/\s+/g, "").slice(0, 8).toUpperCase();

    const rows = [];
    let sort = 1;
    let topicIdx = user.id % COURSE_TOPICS.length;

    for (const day of WEEK_DAYS) {
      for (let slot = 0; slot < 3; slot += 1) {
        const pc = programClasses[(user.id + sort) % programClasses.length];
        const topic = COURSE_TOPICS[(topicIdx + sort) % COURSE_TOPICS.length];
        const lessonKind = slot === 2 && day.weekdayIndex % 2 === 0 ? "LAB" : "THEORY";
        rows.push({
          programClassId: pc.id,
          dayOfWeek: day.dayOfWeek,
          weekdayIndex: day.weekdayIndex,
          sortOrder: sort,
          lessonKind,
          timeSlot: TIME_SLOTS[(sort + user.id) % TIME_SLOTS.length],
          courseCode: `${deptCode}${pc.classYear}${String(sort).padStart(2, "0")}`,
          courseName: `[${facName} / ${deptName}] ${topic} (${pc.classYear}. sınıf)`,
          classroom: campusKRoom(user.id, sort),
          instructor: user.name,
          instructorUserId: user.id,
        });
        sort += 1;
      }
    }

    if (rows.length) {
      await prisma.courseScheduleEntry.createMany({ data: rows });
      usersFilled += 1;
      rowsCreated += rows.length;
    }
  }

  console.log(
    `Seed OK: ${usersFilled} akademisyene kişisel haftalık program eklendi (${rowsCreated} ders satırı, hedef ≥${MIN_ENTRIES_PER_FACULTY}/kişi).`
  );
}

module.exports = { ensureEveryFacultyWeeklySchedule };

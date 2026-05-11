const { PrismaClient } = require("@prisma/client");
const { weekdayIndexFromLabel, normalizeLessonKind } = require("../utils/scheduleWeekday");
const { ensureDepartmentClassrooms } = require("../utils/ensureDepartmentClassrooms");

const prisma = new PrismaClient();

const TR_WEEKDAY_LABELS = [
  "Pazar",
  "Pazartesi",
  "Salı",
  "Çarşamba",
  "Perşembe",
  "Cuma",
  "Cumartesi",
];

/** JS Date.getDay (0=Sun..6=Sat) → Türkçe gün adı + 1=Pazartesi indeksi */
function describeToday(now) {
  const jsDay = now.getDay();
  // Pazartesi=1, Pazar=7 dönüşümü
  const weekdayIndex = jsDay === 0 ? 7 : jsDay;
  const label = TR_WEEKDAY_LABELS[jsDay];
  return { label, weekdayIndex };
}

const scheduleSeed = [
  {
    day: "Monday",
    course: "Software Engineering",
    time: "09:00 - 10:50",
    classroom: "B-201",
    instructor: "Dr. Elif Yilmaz",
  },
  {
    day: "Tuesday",
    course: "Mobile Programming",
    time: "11:00 - 12:50",
    classroom: "C-105",
    instructor: "Dr. Ahmet Demir",
  },
];

const ensureSeedData = async () => {
  const scheduleCount = await prisma.schedule.count();

  if (scheduleCount === 0) {
    await prisma.schedule.createMany({ data: scheduleSeed });
  }
};

const mapEntryToLegacyShape = (e) => {
  const kind = normalizeLessonKind(e.lessonKind);
  return {
    id: e.id,
    day: e.dayOfWeek,
    weekdayIndex: e.weekdayIndex ?? weekdayIndexFromLabel(e.dayOfWeek),
    sortOrder: e.sortOrder ?? 0,
    lessonKind: kind,
    isLab: kind === "LAB",
    course: e.courseName,
    courseCode: e.courseCode || null,
    time: e.timeSlot,
    classroom: e.classroom,
    instructor: e.instructor,
  };
};

const getSchedule = async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { programClassId: true, role: true, name: true },
    });

    if (user?.programClassId) {
      const entries = await prisma.courseScheduleEntry.findMany({
        where: { programClassId: user.programClassId },
        orderBy: [{ weekdayIndex: "asc" }, { sortOrder: "asc" }, { id: "asc" }],
      });
      return res.status(200).json({
        schedule: entries.map(mapEntryToLegacyShape),
        needsProgramAssignment: false,
      });
    }

    if (user?.role === "FACULTY") {
      const instructorName = String(user.name || "").trim();
      if (instructorName) {
        const ownEntries = await prisma.courseScheduleEntry.findMany({
          where: {
            instructor: { contains: instructorName },
          },
          orderBy: [{ weekdayIndex: "asc" }, { sortOrder: "asc" }, { id: "asc" }],
        });
        return res.status(200).json({
          schedule: ownEntries.map(mapEntryToLegacyShape),
          needsProgramAssignment: false,
        });
      }
    }

    if (user?.role === "STUDENT") {
      return res.status(200).json({
        schedule: [],
        needsProgramAssignment: true,
      });
    }

    await ensureSeedData();
    const legacy = await prisma.schedule.findMany({ orderBy: { id: "asc" } });
    return res.status(200).json({ schedule: legacy, needsProgramAssignment: false });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to fetch schedule.",
      error: error.message,
    });
  }
};

const getClassrooms = async (_req, res) => {
  try {
    await ensureSeedData();
    await ensureDepartmentClassrooms(prisma);
    const classrooms = await prisma.classroom.findMany({
      where: { departmentId: { not: null } },
      include: {
        department: {
          include: { faculty: true },
        },
      },
      orderBy: [
        { department: { faculty: { sortOrder: "asc" } } },
        { department: { name: "asc" } },
        { sortOrder: "asc" },
        { id: "asc" },
      ],
    });
    return res.status(200).json({ classrooms });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to fetch classrooms.",
      error: error.message,
    });
  }
};

/**
 * Tüm sınıflar için anlık doluluk durumu, bugünkü ders programı ve etkinlik listesi.
 * İstemci kendi yerel saatine göre o anki dersin/etkinliğin bitiş zamanını ve
 * boş/dolu rozetlerini hesaplar; ek olarak en yakın boş alternatifi önerir.
 */
const getClassroomsStatus = async (_req, res) => {
  try {
    await ensureSeedData();
    await ensureDepartmentClassrooms(prisma);

    const now = new Date();
    const today = describeToday(now);

    const classrooms = await prisma.classroom.findMany({
      where: { departmentId: { not: null } },
      include: {
        department: { include: { faculty: true } },
      },
      orderBy: [
        { department: { faculty: { sortOrder: "asc" } } },
        { department: { name: "asc" } },
        { sortOrder: "asc" },
        { id: "asc" },
      ],
    });

    const todayEntries = await prisma.courseScheduleEntry.findMany({
      where: { weekdayIndex: today.weekdayIndex },
      include: {
        programClass: {
          include: { department: { include: { faculty: true } } },
        },
      },
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    });

    const startOfDay = new Date(now);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(now);
    endOfDay.setHours(23, 59, 59, 999);

    const todayEvents = await prisma.event.findMany({
      where: {
        date: { gte: startOfDay, lte: endOfDay },
      },
      orderBy: { date: "asc" },
    });

    return res.status(200).json({
      serverNowIso: now.toISOString(),
      todayLabel: today.label,
      todayWeekdayIndex: today.weekdayIndex,
      classrooms,
      todayScheduleEntries: todayEntries.map((e) => ({
        id: e.id,
        classroom: e.classroom,
        dayOfWeek: e.dayOfWeek,
        weekdayIndex: e.weekdayIndex,
        timeSlot: e.timeSlot,
        courseName: e.courseName,
        courseCode: e.courseCode,
        instructor: e.instructor,
        lessonKind: normalizeLessonKind(e.lessonKind),
        programClass: e.programClass
          ? {
              id: e.programClass.id,
              classYear: e.programClass.classYear,
              department: e.programClass.department
                ? {
                    id: e.programClass.department.id,
                    name: e.programClass.department.name,
                    faculty: e.programClass.department.faculty
                      ? {
                          id: e.programClass.department.faculty.id,
                          name: e.programClass.department.faculty.name,
                        }
                      : null,
                  }
                : null,
            }
          : null,
      })),
      todayEvents: todayEvents.map((ev) => ({
        id: ev.id,
        title: ev.title,
        location: ev.location,
        date: ev.date,
        content: ev.content,
        category: ev.category,
      })),
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to fetch classroom status.",
      error: error.message,
    });
  }
};

module.exports = {
  getSchedule,
  getClassrooms,
  getClassroomsStatus,
};

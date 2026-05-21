const { PrismaClient } = require("@prisma/client");
const { weekdayIndexFromLabel, normalizeLessonKind } = require("../utils/scheduleWeekday");
const { ensureDepartmentClassrooms } = require("../utils/ensureDepartmentClassrooms");
const { getClassroomAvailability } = require("../utils/classroomAvailability");
const { getHolidayForDate, toIsoDate } = require("../utils/turkishHolidays");
const { createFacultyAlertIfNew } = require("../utils/facultyAlerts");
const { createAppNotification } = require("../utils/appNotifications");
const { getEffectiveNow, addSimulatedMinutes, getSimulatedOffsetMs } = require("../utils/simulatedTime");
const {
  formatClassroomRecord,
  resolveUserFacultyId,
  loadUserContext,
  loadStudentScheduleEntries,
  loadFacultyTodayEntries,
  buildLiveClassroomRooms,
  mapScheduleEntry,
  findNextFacultyClassConflict,
  roomNamesMatch,
} = require("../utils/classroomScope");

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

function shouldShowMakeupEntry(e, now) {
  if (normalizeLessonKind(e.lessonKind) !== "MAKEUP") return true;
  if (!e.sessionDate) return true;
  const today = toIsoDate(now);
  const sd = toIsoDate(e.sessionDate);
  return sd >= today;
}

const scheduleEntryInclude = {
  programClass: {
    include: {
      department: {
        include: { faculty: true },
      },
    },
  },
};

const mapEntryToLegacyShape = (e) => {
  const kind = normalizeLessonKind(e.lessonKind);
  const room = String(e.classroom || "").trim();
  const instr = String(e.instructor || "").trim();
  const dept = e.programClass?.department;
  const fac = dept?.faculty;
  const classYear = e.programClass?.classYear;
  return {
    id: e.id,
    day: e.dayOfWeek,
    weekdayIndex: e.weekdayIndex ?? weekdayIndexFromLabel(e.dayOfWeek),
    sortOrder: e.sortOrder ?? 0,
    lessonKind: kind,
    isLab: kind === "LAB",
    isMakeup: kind === "MAKEUP",
    sessionDate: e.sessionDate ? toIsoDate(e.sessionDate) : null,
    course: e.courseName,
    courseCode: e.courseCode || null,
    time: e.timeSlot,
    classroom: room && room !== "-" ? room : "Derslik atanmadı",
    instructor: instr || "Akademisyen atanmadı",
    facultyName: fac?.name || null,
    departmentName: dept?.name || null,
    classYear: classYear ?? null,
    programClassLabel:
      classYear != null && dept?.name
        ? `${dept.name} · ${classYear}. sınıf`
        : dept?.name || null,
  };
};

const filterScheduleEntries = (entries, now = new Date()) =>
  entries.filter((e) => shouldShowMakeupEntry(e, now) && !e.cancelledAt);

const getSchedule = async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { programClassId: true, role: true, name: true },
    });

    const holiday = getHolidayForDate(getEffectiveNow());

    if (user?.programClassId) {
      const entries = await prisma.courseScheduleEntry.findMany({
        where: { programClassId: user.programClassId, cancelledAt: null },
        include: scheduleEntryInclude,
        orderBy: [{ weekdayIndex: "asc" }, { sortOrder: "asc" }, { id: "asc" }],
      });
      return res.status(200).json({
        schedule: holiday
          ? []
          : filterScheduleEntries(entries).map(mapEntryToLegacyShape),
        needsProgramAssignment: false,
        isOfficialHoliday: Boolean(holiday),
        holiday,
      });
    }

    if (user?.role === "FACULTY") {
      const instructorName = String(user.name || "").trim();
      const ownEntries = await prisma.courseScheduleEntry.findMany({
        where: {
          cancelledAt: null,
          OR: [
            { instructorUserId: req.user.id },
            ...(instructorName ? [{ instructor: { contains: instructorName } }] : []),
          ],
        },
        include: scheduleEntryInclude,
        orderBy: [{ weekdayIndex: "asc" }, { sortOrder: "asc" }, { id: "asc" }],
      });
      const facultyUser = await prisma.user.findUnique({
        where: { id: req.user.id },
        select: {
          department: { select: { name: true, faculty: { select: { name: true } } } },
        },
      });
      return res.status(200).json({
        schedule: holiday
          ? []
          : filterScheduleEntries(ownEntries).map(mapEntryToLegacyShape),
        needsProgramAssignment: false,
        isOfficialHoliday: Boolean(holiday),
        holiday,
        facultyProfile: facultyUser?.department
          ? {
              facultyName: facultyUser.department.faculty?.name,
              departmentName: facultyUser.department.name,
            }
          : null,
      });
    }

    if (user?.role === "STUDENT") {
      return res.status(200).json({
        schedule: [],
        needsProgramAssignment: true,
        isOfficialHoliday: Boolean(holiday),
        holiday,
      });
    }

    await ensureSeedData();
    const legacy = await prisma.schedule.findMany({ orderBy: { id: "asc" } });
    return res.status(200).json({
      schedule: holiday ? [] : legacy,
      needsProgramAssignment: false,
      isOfficialHoliday: Boolean(holiday),
      holiday,
    });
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
const getClassroomsStatus = async (req, res) => {
  try {
    await ensureSeedData();

    const now = getEffectiveNow();
    const today = describeToday(now);
    const holiday = getHolidayForDate(now);
    const nowMin = now.getHours() * 60 + now.getMinutes();

    const user = await loadUserContext(prisma, req.user.id);
    const role = user?.role || "STUDENT";
    const isAdmin = role === "ADMIN";
    const viewMode = isAdmin ? "admin" : role === "FACULTY" ? "faculty" : "student";
    const refreshIntervalSec = isAdmin ? 1 : 60;
    const facultyId = await resolveUserFacultyId(prisma, user);

    const classroomWhere = { departmentId: { not: null } };
    if (facultyId && !isAdmin) {
      classroomWhere.department = { facultyId };
    }

    const classrooms = await prisma.classroom.findMany({
      where: classroomWhere,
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

    const startOfDay = new Date(now);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(now);
    endOfDay.setHours(23, 59, 59, 999);

    const todayEvents = await prisma.event.findMany({
      where: { date: { gte: startOfDay, lte: endOfDay } },
      orderBy: { date: "asc" },
    });

    const basePayload = {
      serverNowIso: now.toISOString(),
      simulatedOffsetMs:
        process.env.ALLOW_TIME_SIMULATION === "1" || process.env.ALLOW_TIME_SIMULATION === "true"
          ? getSimulatedOffsetMs()
          : 0,
      todayLabel: today.label,
      todayWeekdayIndex: today.weekdayIndex,
      viewMode,
      scopeLabel: isAdmin ? "Tüm kampüs (üniversite geneli)" : null,
      allCampus: isAdmin,
      isOfficialHoliday: Boolean(holiday),
      holiday,
      faculty: user?.department?.faculty ||
        user?.programClass?.department?.faculty ||
        null,
    };

    const todayEntries = await prisma.courseScheduleEntry.findMany({
      where: { weekdayIndex: today.weekdayIndex, cancelledAt: null },
      include: {
        programClass: {
          include: { department: { include: { faculty: true } } },
        },
      },
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    });

    /** Doluluk: tüm kampüsün bugünkü programı (fakülte filtresi yalnızca derslik listesinde). */
    const occupancyTodayEntries = todayEntries;

    if (viewMode === "student") {
      const myEntries = await loadStudentScheduleEntries(prisma, user?.programClassId);
      const rooms = buildLiveClassroomRooms({
        classrooms,
        todayEntries: occupancyTodayEntries,
        todayEvents,
        holiday,
        nowMin,
        myEntries,
        todayWeekdayIndex: today.weekdayIndex,
      });

      return res.status(200).json({
        ...basePayload,
        rooms,
        refreshIntervalSec,
        holidayMessage: holiday ? holiday.message : null,
      });
    }

    if (isAdmin) {
      const rooms = buildLiveClassroomRooms({
        classrooms,
        todayEntries,
        todayEvents,
        holiday,
        nowMin,
        todayWeekdayIndex: today.weekdayIndex,
      });

      return res.status(200).json({
        ...basePayload,
        rooms,
        refreshIntervalSec,
        facultyAlerts: [],
        unreadAlertCount: 0,
        holidayMessage: holiday ? holiday.message : null,
      });
    }

    if (role === "FACULTY" && !holiday) {
      const facultyEntries = await loadFacultyTodayEntries(prisma, user.name, today.weekdayIndex);
      const conflict = findNextFacultyClassConflict(facultyEntries, todayEvents, nowMin);
      if (conflict) {
        const { entry, event } = conflict;
        await createFacultyAlertIfNew({
          userId: req.user.id,
          alertType: "UPCOMING_CLASS_CONFLICT",
          title: "Sıradaki dersinizde derslik dolu",
          message: `${entry.timeSlot} — ${entry.classroom} sınıfında şu anda "${event.title}" etkinliği var. Boş bir sınıf seçip öğrencilerinize duyuru ile bildirin.`,
          classroom: entry.classroom,
          relatedEventId: event.id,
        });
        createAppNotification({
          userId: req.user.id,
          type: "FACULTY_ALERT",
          title: "Sıradaki dersinizde derslik dolu",
          body: `${entry.classroom} — ${event.title}`,
          linkKind: "classrooms",
          linkId: event.id,
        }).catch(() => {});
      }
    }

    const alerts = await prisma.facultyAlert.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: "desc" },
      take: 15,
    });
    const unreadCount = alerts.filter((a) => !a.readAt).length;

    const rooms = buildLiveClassroomRooms({
      classrooms,
      todayEntries: occupancyTodayEntries,
      todayEvents,
      holiday,
      nowMin,
      todayWeekdayIndex: today.weekdayIndex,
    });

    return res.status(200).json({
      ...basePayload,
      rooms,
      refreshIntervalSec,
      facultyAlerts: alerts,
      unreadAlertCount: unreadCount,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Derslik durumu alınamadı.",
      error: error.message,
    });
  }
};

const getAvailableClassrooms = async (req, res) => {
  try {
    await ensureDepartmentClassrooms(prisma);
    const { dayOfWeek, timeSlot, date } = req.query;
    if (!dayOfWeek || !timeSlot) {
      return res.status(400).json({
        message: "dayOfWeek ve timeSlot sorgu parametreleri zorunludur.",
      });
    }
    const result = await getClassroomAvailability(prisma, {
      dayOfWeek: String(dayOfWeek),
      timeSlot: String(timeSlot),
      eventDateIso: date ? String(date) : undefined,
    });
    if (!result.ok) {
      return res.status(400).json({ message: result.message });
    }
    return res.status(200).json(result);
  } catch (error) {
    return res.status(500).json({
      message: "Boş sınıf listesi alınamadı.",
      error: error.message,
    });
  }
};

const cancelScheduleEntry = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id) || id < 1) {
      return res.status(400).json({ message: "Geçersiz ders kaydı." });
    }
    const entry = await prisma.courseScheduleEntry.findUnique({
      where: { id },
      include: { programClass: { include: { department: true } } },
    });
    if (!entry) {
      return res.status(404).json({ message: "Ders bulunamadı." });
    }
    if (entry.cancelledAt) {
      return res.status(400).json({ message: "Bu ders zaten iptal edilmiş." });
    }

    const actor = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { id: true, name: true, role: true },
    });
    if (!actor) {
      return res.status(401).json({ message: "Oturum geçersiz." });
    }

    if (actor.role === "FACULTY") {
      const nm = String(actor.name || "").trim();
      const owns =
        entry.instructorUserId === actor.id ||
        (nm && String(entry.instructor || "").includes(nm));
      if (!owns) {
        return res.status(403).json({ message: "Bu dersi iptal etme yetkiniz yok." });
      }
    } else if (actor.role !== "ADMIN") {
      return res.status(403).json({ message: "Yetkisiz." });
    }

    await prisma.courseScheduleEntry.update({
      where: { id },
      data: { cancelledAt: new Date() },
    });

    const instructorName = String(entry.instructor || actor.name || "Öğretim üyesi").trim();
    const students = await prisma.user.findMany({
      where: { programClassId: entry.programClassId, role: "STUDENT" },
      select: { id: true },
    });
    const body = `${instructorName}, ${entry.timeSlot}'ndeki ${entry.courseName} dersini iptal etti.`;
    await Promise.all(
      students.map((s) =>
        createAppNotification({
          userId: s.id,
          type: "SCHEDULE",
          title: "Ders iptali",
          body,
          linkKind: "classrooms",
          linkId: entry.id,
        }).catch(() => {})
      )
    );

    return res.status(200).json({
      ok: true,
      message: "Ders iptal edildi; sınıftaki öğrencilere bildirim gönderildi.",
    });
  } catch (error) {
    return res.status(500).json({ message: "İptal işlenemedi.", error: error.message });
  }
};

const advanceSimulatedTime = async (req, res) => {
  try {
    if (process.env.ALLOW_TIME_SIMULATION !== "1" && process.env.ALLOW_TIME_SIMULATION !== "true") {
      return res.status(403).json({
        message: "Zaman simülasyonu kapalı. backend/.env içine ALLOW_TIME_SIMULATION=1 ekleyin.",
      });
    }
    const raw = req.body?.minutes;
    const minutes = raw === undefined || raw === null ? 40 : Number(raw);
    const now = addSimulatedMinutes(Number.isFinite(minutes) ? minutes : 40);
    return res.status(200).json({
      ok: true,
      serverNowIso: now.toISOString(),
      offsetMs: getSimulatedOffsetMs(),
    });
  } catch (error) {
    return res.status(500).json({ message: "Simülasyon güncellenemedi.", error: error.message });
  }
};

module.exports = {
  getSchedule,
  getClassrooms,
  getClassroomsStatus,
  getAvailableClassrooms,
  cancelScheduleEntry,
  advanceSimulatedTime,
};

const { PrismaClient } = require("@prisma/client");
const { weekdayIndexFromLabel, normalizeLessonKind } = require("../utils/scheduleWeekday");
const {
  validateScheduleEntryFields,
  findScheduleConflicts,
} = require("../utils/scheduleValidation");
const { validateEmail } = require("../utils/validators");
const {
  facultyProgramClassIds,
  facultyMayEditProgramClass,
} = require("../utils/facultyProgramAccess");
const { buildAudienceCreateRows } = require("../utils/announcementVisibility");
const { createAppNotification } = require("../utils/appNotifications");
const { toIsoDate } = require("../utils/turkishHolidays");
const { getClassroomAvailability, roomNamesMatch } = require("../utils/classroomAvailability");

const prisma = new PrismaClient();

const ALLOWED_PROGRAM_YEARS = [2, 4];

async function ensureProgramClassesForDepartment(departmentId, years) {
  const existing = await prisma.programClass.findMany({
    where: { departmentId },
    select: { classYear: true },
  });
  const have = new Set(existing.map((r) => r.classYear));
  const toCreate = [];
  for (let y = 1; y <= years; y += 1) {
    if (!have.has(y)) {
      toCreate.push({ departmentId, classYear: y });
    }
  }
  if (toCreate.length) {
    await prisma.programClass.createMany({ data: toCreate });
  }
  if (years < 4) {
    await prisma.programClass.deleteMany({
      where: { departmentId, classYear: { gt: years } },
    });
  }
}

const listFacultiesTree = async (req, res) => {
  try {
    let faculties = await prisma.faculty.findMany({
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      include: {
        departments: {
          orderBy: { name: "asc" },
          include: {
            programClasses: { orderBy: { classYear: "asc" } },
          },
        },
      },
    });

    if (req.user.role === "FACULTY") {
      const allowed = new Set(await facultyProgramClassIds(req.user.id));
      faculties = faculties
        .map((f) => ({
          ...f,
          departments: f.departments
            .map((d) => ({
              ...d,
              programClasses: d.programClasses.filter((pc) => allowed.has(pc.id)),
            }))
            .filter((d) => d.programClasses.length > 0),
        }))
        .filter((f) => f.departments.length > 0);
    }

    return res.status(200).json({ faculties });
  } catch (error) {
    return res.status(500).json({ message: "Fakülteler yüklenemedi.", error: error.message });
  }
};

const createFaculty = async (req, res) => {
  try {
    const { name, sortOrder } = req.body;
    if (!name || !String(name).trim()) {
      return res.status(400).json({ message: "Fakülte adı gerekli." });
    }
    const faculty = await prisma.faculty.create({
      data: { name: String(name).trim(), sortOrder: Number(sortOrder) || 0 },
    });
    return res.status(201).json({ faculty });
  } catch (error) {
    return res.status(500).json({ message: "Fakülte oluşturulamadı.", error: error.message });
  }
};

const createDepartment = async (req, res) => {
  try {
    const { facultyId, name, programDurationYears } = req.body;
    const years = Number(programDurationYears);
    if (!facultyId || !name || !String(name).trim()) {
      return res.status(400).json({ message: "facultyId ve bölüm adı gerekli." });
    }
    if (!ALLOWED_PROGRAM_YEARS.includes(years)) {
      return res.status(400).json({ message: "programDurationYears 2 veya 4 olmalı." });
    }
    const faculty = await prisma.faculty.findUnique({ where: { id: Number(facultyId) } });
    if (!faculty) {
      return res.status(404).json({ message: "Fakülte bulunamadı." });
    }
    const department = await prisma.department.create({
      data: {
        facultyId: Number(facultyId),
        name: String(name).trim(),
        programDurationYears: years,
      },
    });
    await ensureProgramClassesForDepartment(department.id, years);
    const full = await prisma.department.findUnique({
      where: { id: department.id },
      include: { programClasses: { orderBy: { classYear: "asc" } } },
    });
    return res.status(201).json({ department: full });
  } catch (error) {
    if (error.code === "P2002") {
      return res.status(409).json({ message: "Bu fakültede aynı isimde bölüm var." });
    }
    return res.status(500).json({ message: "Bölüm oluşturulamadı.", error: error.message });
  }
};

const updateDepartmentDuration = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { programDurationYears } = req.body;
    const years = Number(programDurationYears);
    if (!ALLOWED_PROGRAM_YEARS.includes(years)) {
      return res.status(400).json({ message: "programDurationYears 2 veya 4 olmalı." });
    }
    const dep = await prisma.department.update({
      where: { id },
      data: { programDurationYears: years },
    });
    await ensureProgramClassesForDepartment(dep.id, years);
    const full = await prisma.department.findUnique({
      where: { id: dep.id },
      include: { programClasses: { orderBy: { classYear: "asc" } } },
    });
    return res.status(200).json({ department: full });
  } catch (error) {
    if (error.code === "P2025") {
      return res.status(404).json({ message: "Bölüm bulunamadı." });
    }
    return res.status(500).json({ message: "Bölüm güncellenemedi.", error: error.message });
  }
};

const listScheduleEntries = async (req, res) => {
  try {
    const programClassId = Number(req.query.programClassId);
    if (!programClassId) {
      return res.status(400).json({ message: "programClassId sorgu parametresi gerekli." });
    }
    if (req.user.role === "FACULTY") {
      const ok = await facultyMayEditProgramClass(req.user.id, programClassId, req.user.role);
      if (!ok) {
        return res.status(403).json({ message: "Bu sınıfın programını görüntüleme yetkiniz yok." });
      }
    }
    const entries = await prisma.courseScheduleEntry.findMany({
      where: { programClassId },
      orderBy: [{ weekdayIndex: "asc" }, { sortOrder: "asc" }, { id: "asc" }],
    });
    return res.status(200).json({ scheduleEntries: entries });
  } catch (error) {
    return res.status(500).json({ message: "Ders programı yüklenemedi.", error: error.message });
  }
};

const createScheduleEntry = async (req, res) => {
  try {
    const {
      programClassId,
      dayOfWeek,
      timeSlot,
      courseName,
      courseCode,
      classroom,
      instructor,
      lessonKind,
      sortOrder,
    } = req.body;

    const fields = validateScheduleEntryFields({
      programClassId,
      dayOfWeek,
      timeSlot,
      courseName,
    });
    if (!fields.ok) {
      return res.status(400).json({ message: fields.message });
    }

    const pc = await prisma.programClass.findUnique({ where: { id: Number(programClassId) } });
    if (!pc) {
      return res.status(404).json({ message: "Sınıf (program) bulunamadı." });
    }

    const mayEdit = await facultyMayEditProgramClass(req.user.id, programClassId, req.user.role);
    if (!mayEdit) {
      return res.status(403).json({ message: "Bu sınıfın programını düzenleme yetkiniz yok." });
    }
    if (req.user.role === "FACULTY" && normalizeLessonKind(lessonKind) === "MAKEUP") {
      return res.status(403).json({
        message: "Ek/telafi dersi Telafi planlama ekranından ekleyin.",
      });
    }

    const conflicts = await findScheduleConflicts(prisma, {
      programClassId: Number(programClassId),
      dayOfWeek: fields.dayOfWeek,
      range: fields.range,
      classroom: classroom || "-",
    });
    if (conflicts.length) {
      return res.status(409).json({ message: conflicts[0].message });
    }

    const dayLabel = fields.dayOfWeek;
    const entry = await prisma.courseScheduleEntry.create({
      data: {
        programClassId: Number(programClassId),
        dayOfWeek: dayLabel,
        weekdayIndex: fields.weekdayIndex,
        sortOrder: Number.isFinite(Number(sortOrder)) ? Number(sortOrder) : 0,
        lessonKind: normalizeLessonKind(lessonKind),
        timeSlot: fields.timeSlot,
        courseCode:
          courseCode != null && String(courseCode).trim() !== "" ? String(courseCode).trim() : null,
        courseName: String(courseName).trim(),
        classroom: String(classroom || "").trim() || "-",
        instructor: String(instructor || "").trim() || "-",
      },
    });
    return res.status(201).json({ scheduleEntry: entry });
  } catch (error) {
    return res.status(500).json({ message: "Ders satırı eklenemedi.", error: error.message });
  }
};

const updateScheduleEntry = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { dayOfWeek, timeSlot, courseName, courseCode, classroom, instructor, lessonKind, sortOrder } =
      req.body;
    const existing = await prisma.courseScheduleEntry.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ message: "Kayıt bulunamadı." });
    }

    const mayEdit = await facultyMayEditProgramClass(
      req.user.id,
      existing.programClassId,
      req.user.role
    );
    if (!mayEdit) {
      return res.status(403).json({ message: "Bu ders satırını düzenleme yetkiniz yok." });
    }
    if (req.user.role === "FACULTY" && normalizeLessonKind(existing.lessonKind) === "MAKEUP") {
      return res.status(403).json({ message: "Ek ders satırı buradan düzenlenemez." });
    }

    const merged = {
      programClassId: existing.programClassId,
      dayOfWeek: dayOfWeek != null ? dayOfWeek : existing.dayOfWeek,
      timeSlot: timeSlot != null ? timeSlot : existing.timeSlot,
      courseName: courseName != null ? courseName : existing.courseName,
    };
    const fields = validateScheduleEntryFields(merged);
    if (!fields.ok) {
      return res.status(400).json({ message: fields.message });
    }

    const conflicts = await findScheduleConflicts(prisma, {
      programClassId: existing.programClassId,
      dayOfWeek: fields.dayOfWeek,
      range: fields.range,
      classroom: classroom != null ? classroom : existing.classroom,
      excludeId: id,
    });
    if (conflicts.length) {
      return res.status(409).json({ message: conflicts[0].message });
    }

    const nextDay = fields.dayOfWeek;
    const entry = await prisma.courseScheduleEntry.update({
      where: { id },
      data: {
        ...(dayOfWeek != null
          ? { dayOfWeek: nextDay, weekdayIndex: fields.weekdayIndex }
          : {}),
        ...(timeSlot != null ? { timeSlot: fields.timeSlot } : {}),
        ...(courseName != null ? { courseName: String(courseName).trim() } : {}),
        ...(courseCode !== undefined
          ? {
              courseCode:
                courseCode === null || String(courseCode).trim() === ""
                  ? null
                  : String(courseCode).trim(),
            }
          : {}),
        ...(classroom != null ? { classroom: String(classroom).trim() } : {}),
        ...(instructor != null ? { instructor: String(instructor).trim() } : {}),
        ...(lessonKind != null ? { lessonKind: normalizeLessonKind(lessonKind) } : {}),
        ...(sortOrder !== undefined && sortOrder !== null && String(sortOrder) !== ""
          ? { sortOrder: Number(sortOrder) || 0 }
          : {}),
      },
    });
    return res.status(200).json({ scheduleEntry: entry });
  } catch (error) {
    if (error.code === "P2025") {
      return res.status(404).json({ message: "Kayıt bulunamadı." });
    }
    return res.status(500).json({ message: "Güncellenemedi.", error: error.message });
  }
};

const deleteScheduleEntry = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const existing = await prisma.courseScheduleEntry.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ message: "Kayıt bulunamadı." });
    }
    const mayEdit = await facultyMayEditProgramClass(
      req.user.id,
      existing.programClassId,
      req.user.role
    );
    if (!mayEdit) {
      return res.status(403).json({ message: "Bu ders satırını silme yetkiniz yok." });
    }
    await prisma.courseScheduleEntry.delete({ where: { id } });
    return res.status(200).json({ message: "Silindi." });
  } catch (error) {
    if (error.code === "P2025") {
      return res.status(404).json({ message: "Kayıt bulunamadı." });
    }
    return res.status(500).json({ message: "Silinemedi.", error: error.message });
  }
};

const studentListSelect = {
  id: true,
  name: true,
  email: true,
  studentNumber: true,
  avatarUrl: true,
  programClassId: true,
  programClass: {
    select: {
      id: true,
      classYear: true,
      department: {
        select: {
          id: true,
          name: true,
          programDurationYears: true,
          faculty: { select: { id: true, name: true } },
        },
      },
    },
  },
};

const listStudents = async (req, res) => {
  try {
    const q = String(req.query.q || "").trim();
    const rawPc = req.query.programClassId;
    const skip = Math.max(Number(req.query.skip) || 0, 0);
    const takeRaw = Number(req.query.take) || 150;
    const take = Math.min(Math.max(takeRaw, 1), 500);

    const where = {
      role: "STUDENT",
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { email: { contains: q, mode: "insensitive" } },
              { studentNumber: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
      ...(rawPc === "unassigned" || rawPc === "null"
        ? { programClassId: null }
        : rawPc !== undefined && rawPc !== "" && !Number.isNaN(Number(rawPc))
          ? { programClassId: Number(rawPc) }
          : {}),
    };

    const [students, total] = await Promise.all([
      prisma.user.findMany({
        where,
        orderBy: { id: "asc" },
        skip,
        take,
        select: studentListSelect,
      }),
      prisma.user.count({ where }),
    ]);

    return res.status(200).json({ students, total, skip, take });
  } catch (error) {
    return res.status(500).json({ message: "Öğrenciler yüklenemedi.", error: error.message });
  }
};

const bulkAssignStudentsByEmails = async (req, res) => {
  try {
    const { emails, programClassId } = req.body;
    const pcId = Number(programClassId);
    if (!Number.isFinite(pcId) || pcId < 1) {
      return res.status(400).json({ message: "Geçerli programClassId gerekli." });
    }

    const pc = await prisma.programClass.findUnique({ where: { id: pcId } });
    if (!pc) {
      return res.status(404).json({ message: "Sınıf bulunamadı." });
    }

    const rawList = Array.isArray(emails) ? emails : String(emails || "").split(/[\n,;\t\r]+/);
    const normalized = [
      ...new Set(
        rawList
          .map((e) => String(e).trim().toLowerCase())
          .filter((e) => e.length > 0)
      ),
    ];

    if (normalized.length === 0) {
      return res.status(400).json({ message: "En az bir e-posta girin." });
    }
    if (normalized.length > 5000) {
      return res.status(400).json({ message: "Tek seferde en fazla 5000 e-posta." });
    }

    const invalid = normalized.filter((e) => !validateEmail(e).ok);
    if (invalid.length) {
      return res.status(400).json({
        message: `Geçersiz e-posta formatı (${invalid.length} adet). Örnek: ogr0001@bulk.hku.local`,
      });
    }

    const result = await prisma.user.updateMany({
      where: { role: "STUDENT", email: { in: normalized } },
      data: { programClassId: pcId },
    });

    return res.status(200).json({
      message: "Toplu atama tamamlandı.",
      requestedCount: normalized.length,
      updatedCount: result.count,
    });
  } catch (error) {
    return res.status(500).json({ message: "Toplu atama başarısız.", error: error.message });
  }
};

const patchStudentProgramClass = async (req, res) => {
  try {
    const userId = Number(req.params.userId);
    const { programClassId, avatarUrl } = req.body;
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.role !== "STUDENT") {
      return res.status(404).json({ message: "Öğrenci bulunamadı." });
    }

    const data = {};

    if (programClassId !== undefined) {
      if (programClassId === null || programClassId === "") {
        data.programClassId = null;
      } else {
        const pcId = Number(programClassId);
        const pc = await prisma.programClass.findUnique({ where: { id: pcId } });
        if (!pc) {
          return res.status(404).json({ message: "Program sınıfı bulunamadı." });
        }
        data.programClassId = pcId;
      }
    }

    if (avatarUrl !== undefined) {
      if (avatarUrl === null || avatarUrl === "") {
        data.avatarUrl = null;
      } else {
        const v = String(avatarUrl).trim();
        if (v.length > 2048) {
          return res.status(400).json({ message: "Avatar adresi çok uzun." });
        }
        if (!/^https:\/\//i.test(v)) {
          return res.status(400).json({ message: "Avatar https:// ile başlamalıdır." });
        }
        data.avatarUrl = v;
      }
    }

    if (studentNumber !== undefined) {
      if (studentNumber === null || studentNumber === "") {
        data.studentNumber = null;
      } else {
        const sn = String(studentNumber).trim();
        if (sn.length > 64) {
          return res.status(400).json({ message: "Öğrenci numarası çok uzun." });
        }
        const clash = await prisma.user.findFirst({
          where: { studentNumber: sn, NOT: { id: userId } },
          select: { id: true },
        });
        if (clash) {
          return res.status(409).json({ message: "Bu öğrenci numarası başka kayıtta kullanılıyor." });
        }
        data.studentNumber = sn;
      }
    }

    if (Object.keys(data).length === 0) {
      return res.status(400).json({
        message: "Güncellenecek alan yok (programClassId, avatarUrl ve/veya studentNumber gönderin).",
      });
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data,
      include: {
        programClass: { include: { department: { include: { faculty: true } } } },
      },
    });
    return res.status(200).json({ user: updated });
  } catch (error) {
    return res.status(500).json({ message: "Atama yapılamadı.", error: error.message });
  }
};

/** Akademisyenin verdiği dersler (atanmış sınıflardan). */
const listFacultyTeaching = async (req, res) => {
  try {
    if (req.user.role !== "FACULTY" && req.user.role !== "ADMIN") {
      return res.status(403).json({ message: "Yalnızca öğretim üyeleri." });
    }
    const me = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { name: true },
    });
    const name = String(me?.name || "").trim();
    const pcIds =
      req.user.role === "ADMIN"
        ? (await prisma.programClass.findMany({ select: { id: true } })).map((p) => p.id)
        : await facultyProgramClassIds(req.user.id);

    if (!pcIds.length) {
      return res.status(200).json({ courses: [], programClasses: [] });
    }

    const entries = await prisma.courseScheduleEntry.findMany({
      where: {
        programClassId: { in: pcIds },
        lessonKind: { not: "MAKEUP" },
        cancelledAt: null,
        ...(name ? { instructor: { contains: name } } : {}),
      },
      include: {
        programClass: {
          include: { department: { include: { faculty: true } } },
        },
      },
      orderBy: [{ courseName: "asc" }, { id: "asc" }],
    });

    const seen = new Set();
    const courses = [];
    for (const e of entries) {
      const key = `${e.programClassId}:${e.courseCode || ""}:${e.courseName}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const pc = e.programClass;
      courses.push({
        id: e.id,
        courseName: e.courseName,
        courseCode: e.courseCode,
        programClassId: e.programClassId,
        defaultDay: e.dayOfWeek,
        defaultTimeSlot: e.timeSlot,
        defaultClassroom: e.classroom,
        label: `${e.courseName}${e.courseCode ? ` (${e.courseCode})` : ""} — ${
          pc?.department?.faculty?.name || ""
        } › ${pc?.department?.name || ""} › ${pc?.classYear}. sınıf`,
      });
    }

    const programClasses = await prisma.programClass.findMany({
      where: { id: { in: pcIds } },
      include: { department: { include: { faculty: true } } },
      orderBy: [{ departmentId: "asc" }, { classYear: "asc" }],
    });

    return res.status(200).json({
      courses,
      programClasses: programClasses.map((pc) => ({
        id: pc.id,
        classYear: pc.classYear,
        label: `${pc.department?.faculty?.name || ""} › ${pc.department?.name || ""} › ${pc.classYear}. sınıf`,
      })),
    });
  } catch (error) {
    return res.status(500).json({ message: "Ders listesi yüklenemedi.", error: error.message });
  }
};

/** Ek/telafi ders: programa ekler + hedef sınıfa duyuru. */
const createMakeupLesson = async (req, res) => {
  try {
    const {
      programClassId,
      courseName,
      courseCode,
      dayOfWeek,
      timeSlot,
      classroom,
      sessionDate,
      notes,
    } = req.body;

    const pcId = Number(programClassId);
    const mayEdit = await facultyMayEditProgramClass(req.user.id, pcId, req.user.role);
    if (!mayEdit) {
      return res.status(403).json({ message: "Bu sınıfa ek ders ekleme yetkiniz yok." });
    }

    const fields = validateScheduleEntryFields({
      programClassId: pcId,
      dayOfWeek,
      timeSlot,
      courseName,
    });
    if (!fields.ok) {
      return res.status(400).json({ message: fields.message });
    }

    const me = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { name: true },
    });
    const instructor = String(me?.name || "").trim() || "-";

    let sessionDt = null;
    const sessionIso = sessionDate ? String(sessionDate).slice(0, 10) : null;
    if (sessionIso) {
      const d = new Date(`${sessionIso}T12:00:00`);
      if (Number.isFinite(d.getTime())) sessionDt = d;
    }

    const room = String(classroom || "").trim();
    if (room && room !== "-") {
      const avail = await getClassroomAvailability(prisma, {
        dayOfWeek: fields.dayOfWeek,
        timeSlot: fields.timeSlot,
        eventDateIso: sessionIso ? `${sessionIso}T12:00:00` : undefined,
      });
      if (!avail.ok) {
        return res.status(400).json({ message: avail.message });
      }
      const busy = avail.busyClassrooms.find((b) => roomNamesMatch(b.name, room));
      if (busy) {
        return res.status(409).json({
          message: `Seçilen saatte "${room}" dolu (${busy.conflict?.title || "çakışan kayıt"}). Liste yenileyip başka derslik seçin.`,
        });
      }
    }

    const entry = await prisma.courseScheduleEntry.create({
      data: {
        programClassId: pcId,
        dayOfWeek: fields.dayOfWeek,
        weekdayIndex: fields.weekdayIndex,
        sortOrder: 99,
        lessonKind: "MAKEUP",
        timeSlot: fields.timeSlot,
        courseCode:
          courseCode != null && String(courseCode).trim() !== "" ? String(courseCode).trim() : null,
        courseName: String(courseName).trim(),
        classroom: String(classroom || "").trim() || "-",
        instructor,
        sessionDate: sessionDt,
      },
    });

    const dateForAnn = sessionDt || new Date();
    const annTitle = `Ek ders: ${entry.courseName}`;
    const annBody = [
      "Telafi / ek ders",
      "",
      `Ders: ${entry.courseName}`,
      `Gün: ${fields.dayOfWeek}`,
      `Saat: ${fields.timeSlot}`,
      `Derslik: ${entry.classroom}`,
      sessionDt ? `Tarih: ${toIsoDate(sessionDt)}` : null,
      notes ? String(notes).trim() : null,
    ]
      .filter(Boolean)
      .join("\n");

    const audienceRows = buildAudienceCreateRows([pcId], []);
    await prisma.announcement.create({
      data: {
        title: annTitle,
        content: annBody,
        category: "Telafi",
        date: dateForAnn,
        authorId: req.user.id,
        audienceScope: "TARGETED",
        audiences: { create: audienceRows },
      },
    });

    const students = await prisma.user.findMany({
      where: { role: "STUDENT", programClassId: pcId },
      select: { id: true },
      take: 50,
    });
    for (const s of students) {
      createAppNotification({
        userId: s.id,
        type: "SCHEDULE",
        title: annTitle,
        body: `${fields.dayOfWeek} ${fields.timeSlot} · ${entry.classroom}`,
        linkKind: "schedule",
        linkId: entry.id,
      }).catch(() => {});
    }

    return res.status(201).json({
      message: "Ek ders programa eklendi ve sınıfa duyuruldu.",
      scheduleEntry: entry,
    });
  } catch (error) {
    return res.status(500).json({ message: "Ek ders eklenemedi.", error: error.message });
  }
};

module.exports = {
  listFacultiesTree,
  createFaculty,
  createDepartment,
  updateDepartmentDuration,
  listScheduleEntries,
  createScheduleEntry,
  updateScheduleEntry,
  deleteScheduleEntry,
  listFacultyTeaching,
  createMakeupLesson,
  listStudents,
  bulkAssignStudentsByEmails,
  patchStudentProgramClass,
};

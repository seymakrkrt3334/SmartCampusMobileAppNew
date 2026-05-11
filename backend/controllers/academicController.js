const { PrismaClient } = require("@prisma/client");
const { weekdayIndexFromLabel, normalizeLessonKind } = require("../utils/scheduleWeekday");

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

const listFacultiesTree = async (_req, res) => {
  try {
    const faculties = await prisma.faculty.findMany({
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
    if (!programClassId || !dayOfWeek || !timeSlot || !courseName) {
      return res.status(400).json({
        message: "programClassId, dayOfWeek, timeSlot ve courseName gerekli.",
      });
    }
    const pc = await prisma.programClass.findUnique({ where: { id: Number(programClassId) } });
    if (!pc) {
      return res.status(404).json({ message: "Sınıf (program) bulunamadı." });
    }
    const dayLabel = String(dayOfWeek).trim();
    const entry = await prisma.courseScheduleEntry.create({
      data: {
        programClassId: Number(programClassId),
        dayOfWeek: dayLabel,
        weekdayIndex: weekdayIndexFromLabel(dayLabel),
        sortOrder: Number.isFinite(Number(sortOrder)) ? Number(sortOrder) : 0,
        lessonKind: normalizeLessonKind(lessonKind),
        timeSlot: String(timeSlot).trim(),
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
    const nextDay = dayOfWeek != null ? String(dayOfWeek).trim() : existing.dayOfWeek;
    const entry = await prisma.courseScheduleEntry.update({
      where: { id },
      data: {
        ...(dayOfWeek != null
          ? { dayOfWeek: nextDay, weekdayIndex: weekdayIndexFromLabel(nextDay) }
          : {}),
        ...(timeSlot != null ? { timeSlot: String(timeSlot).trim() } : {}),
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

module.exports = {
  listFacultiesTree,
  createFaculty,
  createDepartment,
  updateDepartmentDuration,
  listScheduleEntries,
  createScheduleEntry,
  updateScheduleEntry,
  deleteScheduleEntry,
  listStudents,
  bulkAssignStudentsByEmails,
  patchStudentProgramClass,
};

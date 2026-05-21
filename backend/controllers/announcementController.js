const { PrismaClient } = require("@prisma/client");
const { sendAnnouncementNotification } = require("../services/notificationService");
const {
  isAnnouncementVisible,
  normalizeAudiencePayload,
  buildAudienceCreateRows,
} = require("../utils/announcementVisibility");
const { dispatchAnnouncementNotifications } = require("../utils/announcementNotifications");

const prisma = new PrismaClient();

const announcementInclude = {
  author: {
    select: { id: true, name: true, email: true, role: true },
  },
  audiences: {
    include: {
      programClass: {
        select: {
          id: true,
          classYear: true,
          department: {
            select: {
              id: true,
              name: true,
              faculty: { select: { id: true, name: true } },
            },
          },
        },
      },
      user: { select: { id: true, name: true, email: true } },
    },
  },
};

async function assertFacultyMayTarget(userId, programClassIds, userIds) {
  const facultyClasses = await prisma.facultyProgramClass.findMany({
    where: { userId },
    select: { programClassId: true },
  });
  const allowedPc = new Set(facultyClasses.map((r) => r.programClassId));

  for (const pcId of programClassIds) {
    if (!allowedPc.has(pcId)) {
      return {
        ok: false,
        message: "Yalnızca atandığınız sınıflara duyuru gönderebilirsiniz.",
      };
    }
  }

  if (userIds.length) {
    const students = await prisma.user.findMany({
      where: { id: { in: userIds }, role: "STUDENT" },
      select: { id: true, programClassId: true },
    });
    if (students.length !== userIds.length) {
      return { ok: false, message: "Geçersiz öğrenci seçimi." };
    }
    for (const s of students) {
      if (!s.programClassId || !allowedPc.has(s.programClassId)) {
        return {
          ok: false,
          message: "Seçilen öğrenciler yalnızca kendi sınıflarınızdan olmalıdır.",
        };
      }
    }
  }

  return { ok: true };
}

const createAnnouncement = async (req, res) => {
  try {
    const { title, content, date, category } = req.body;
    const authorId = req.user.id;
    const role = req.user.role;

    if (!title || !content || !date) {
      return res.status(400).json({
        message: "Başlık, içerik ve tarih zorunludur.",
      });
    }

    const { programClassIds, userIds, audienceScope } = normalizeAudiencePayload(req.body);

    let finalScope = audienceScope;
    if (role === "FACULTY") {
      finalScope = "TARGETED";
      if (programClassIds.length === 0 && userIds.length === 0) {
        return res.status(400).json({
          message: "En az bir sınıf veya öğrenci seçin.",
        });
      }
      const check = await assertFacultyMayTarget(authorId, programClassIds, userIds);
      if (!check.ok) {
        return res.status(403).json({ message: check.message });
      }
    } else if (role === "ADMIN") {
      if (finalScope === "TARGETED" && programClassIds.length === 0 && userIds.length === 0) {
        return res.status(400).json({
          message: "Hedefli duyuru için sınıf veya öğrenci seçin; okul geneli için audienceScope: SCHOOL kullanın.",
        });
      }
      if (finalScope !== "SCHOOL" && req.body.notifyAllFaculty !== false) {
        finalScope = "TARGETED";
      }
    }

    const audienceRows = buildAudienceCreateRows(programClassIds, userIds);

    const announcement = await prisma.announcement.create({
      data: {
        title: String(title).trim(),
        content: String(content).trim(),
        category: category || "General",
        date: new Date(date),
        authorId,
        audienceScope: finalScope,
        ...(audienceRows.length
          ? {
              audiences: {
                create: audienceRows,
              },
            }
          : {}),
      },
      include: announcementInclude,
    });

    sendAnnouncementNotification({ title, content }).catch(() => {});

    let notifyStats = { sent: 0, facultyCount: 0 };
    if (role === "ADMIN") {
      notifyStats = await dispatchAnnouncementNotifications(prisma, {
        announcementId: announcement.id,
        title: announcement.title,
        content: announcement.content,
        audienceScope: finalScope,
        programClassIds,
        userIds,
        authorRole: role,
      });
    }

    return res.status(201).json({
      message:
        role === "ADMIN" && notifyStats.facultyCount > 0
          ? `Duyuru oluşturuldu. ${notifyStats.facultyCount} akademisyene ve seçilen öğrencilere bildirim gönderildi.`
          : "Duyuru oluşturuldu.",
      announcement,
      notificationsSent: notifyStats.sent,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Duyuru oluşturulamadı.",
      error: error.message,
    });
  }
};

const getAnnouncements = async (req, res) => {
  try {
    const viewer = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { id: true, role: true, programClassId: true },
    });

    const all = await prisma.announcement.findMany({
      include: announcementInclude,
      orderBy: { createdAt: "desc" },
    });

    const announcements = all.filter((ann) => isAnnouncementVisible(ann, viewer));

    return res.status(200).json({
      announcements,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Duyurular yüklenemedi.",
      error: error.message,
    });
  }
};

const getAnnouncementAudienceOptions = async (req, res) => {
  try {
    const userId = req.user.id;
    const role = req.user.role;

    if (role === "ADMIN") {
      const faculties = await prisma.faculty.findMany({
        orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
        select: {
          id: true,
          name: true,
          departments: {
            orderBy: { name: "asc" },
            select: {
              id: true,
              name: true,
              programClasses: {
                orderBy: { classYear: "asc" },
                select: { id: true, classYear: true },
              },
            },
          },
        },
      });

      const programClasses = [];
      for (const f of faculties) {
        for (const d of f.departments) {
          for (const pc of d.programClasses) {
            programClasses.push({
              id: pc.id,
              classYear: pc.classYear,
              label: `${f.name} › ${d.name} › ${pc.classYear}. sınıf`,
              departmentId: d.id,
              facultyId: f.id,
            });
          }
        }
      }

      const facultyCount = await prisma.user.count({ where: { role: "FACULTY" } });

      const students = await prisma.user.findMany({
        where: { role: "STUDENT" },
        select: {
          id: true,
          name: true,
          email: true,
          studentNumber: true,
          programClassId: true,
          programClass: {
            select: {
              classYear: true,
              department: {
                select: { name: true, faculty: { select: { name: true } } },
              },
            },
          },
        },
        orderBy: { id: "asc" },
        take: 500,
      });

      return res.status(200).json({
        role: "ADMIN",
        canSchoolWide: true,
        notifyAllFaculty: true,
        facultyCount,
        programClasses,
        students: students.map((s) => ({
          id: s.id,
          name: s.name,
          email: s.email,
          studentNumber: s.studentNumber,
          programClassId: s.programClassId,
          label: s.programClass
            ? `${s.name} (${s.programClass.department?.faculty?.name} › ${s.programClass.department?.name} › ${s.programClass.classYear}. sınıf)`
            : s.name,
        })),
      });
    }

    if (role !== "FACULTY") {
      return res.status(403).json({ message: "Yalnızca akademisyen veya yönetici kullanabilir." });
    }

    const me = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        departmentId: true,
        department: {
          select: {
            id: true,
            name: true,
            faculty: { select: { id: true, name: true } },
          },
        },
        facultyClasses: {
          include: {
            programClass: {
              select: {
                id: true,
                classYear: true,
                department: {
                  select: {
                    id: true,
                    name: true,
                    faculty: { select: { id: true, name: true } },
                  },
                },
              },
            },
          },
        },
      },
    });

    const programClasses = (me?.facultyClasses || []).map((fc) => {
      const pc = fc.programClass;
      const dep = pc?.department;
      const fac = dep?.faculty;
      return {
        id: pc.id,
        classYear: pc.classYear,
        label: `${fac?.name || "Fakülte"} › ${dep?.name || "Bölüm"} › ${pc.classYear}. sınıf`,
        departmentId: dep?.id,
        facultyId: fac?.id,
      };
    });

    const pcIds = programClasses.map((p) => p.id);
    const students =
      pcIds.length === 0
        ? []
        : await prisma.user.findMany({
            where: { role: "STUDENT", programClassId: { in: pcIds } },
            select: {
              id: true,
              name: true,
              email: true,
              studentNumber: true,
              programClassId: true,
            },
            orderBy: { name: "asc" },
            take: 800,
          });

    return res.status(200).json({
      role: "FACULTY",
      canSchoolWide: false,
      faculty: me?.department?.faculty
        ? { id: me.department.faculty.id, name: me.department.faculty.name }
        : null,
      department: me?.department
        ? { id: me.department.id, name: me.department.name }
        : null,
      programClasses,
      students: students.map((s) => ({
        id: s.id,
        name: s.name,
        email: s.email,
        studentNumber: s.studentNumber,
        programClassId: s.programClassId,
        label: `${s.name}${s.studentNumber ? ` · ${s.studentNumber}` : ""}`,
      })),
    });
  } catch (error) {
    return res.status(500).json({
      message: "Hedef kitle listesi yüklenemedi.",
      error: error.message,
    });
  }
};

const deleteAnnouncement = async (req, res) => {
  try {
    const announcementId = Number(req.params.id);

    if (!Number.isInteger(announcementId)) {
      return res.status(400).json({
        message: "Geçersiz duyuru kimliği.",
      });
    }

    const existingAnnouncement = await prisma.announcement.findUnique({
      where: { id: announcementId },
    });

    if (!existingAnnouncement) {
      return res.status(404).json({
        message: "Duyuru bulunamadı.",
      });
    }

    await prisma.announcement.delete({
      where: { id: announcementId },
    });

    return res.status(200).json({
      message: "Duyuru silindi.",
    });
  } catch (error) {
    return res.status(500).json({
      message: "Duyuru silinemedi.",
      error: error.message,
    });
  }
};

module.exports = {
  createAnnouncement,
  getAnnouncements,
  getAnnouncementAudienceOptions,
  deleteAnnouncement,
};

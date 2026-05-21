const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

const userPublic = {
  id: true,
  name: true,
  email: true,
  role: true,
  studentNumber: true,
};

/**
 * Öğrencinin programındaki ders satırlarından mesaj atabileceği öğretim üyesi kullanıcıları (benzersiz).
 */
async function getMessagingFacultyForStudentProgramClass(programClassId) {
  if (!programClassId) return [];

  const entries = await prisma.courseScheduleEntry.findMany({
    where: { programClassId, instructorUserId: { not: null }, cancelledAt: null },
    select: { instructorUserId: true },
  });
  const ids = [...new Set(entries.map((e) => e.instructorUserId).filter(Boolean))];
  if (!ids.length) return [];

  return prisma.user.findMany({
    where: { id: { in: ids }, role: "FACULTY" },
    select: userPublic,
    orderBy: { name: "asc" },
  });
}

async function getMessagingFacultyForStudentUser(studentUserId) {
  const stu = await prisma.user.findUnique({
    where: { id: studentUserId },
    select: { id: true, role: true, programClassId: true },
  });
  if (!stu || stu.role !== "STUDENT" || !stu.programClassId) return [];
  return getMessagingFacultyForStudentProgramClass(stu.programClassId);
}

async function studentMayMessageFaculty(studentUserId, facultyUserId) {
  const allowed = await getMessagingFacultyForStudentUser(studentUserId);
  return allowed.some((u) => u.id === facultyUserId);
}

/**
 * Akademisyenin atandığı program sınıflarındaki öğrenciler (yeni mesaj alıcı listesi).
 */
async function getMessagingStudentsForFaculty(facultyUserId) {
  const links = await prisma.facultyProgramClass.findMany({
    where: { userId: facultyUserId },
    select: { programClassId: true },
  });
  const pcIds = [...new Set(links.map((l) => l.programClassId))];
  if (!pcIds.length) return [];

  return prisma.user.findMany({
    where: { role: "STUDENT", programClassId: { in: pcIds } },
    select: userPublic,
    orderBy: { name: "asc" },
    take: 500,
  });
}

module.exports = {
  getMessagingFacultyForStudentProgramClass,
  getMessagingFacultyForStudentUser,
  studentMayMessageFaculty,
  getMessagingStudentsForFaculty,
};

const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function facultyProgramClassIds(userId) {
  const rows = await prisma.facultyProgramClass.findMany({
    where: { userId },
    select: { programClassId: true },
  });
  return rows.map((r) => r.programClassId);
}

async function facultyMayEditProgramClass(userId, programClassId, role) {
  if (role === "ADMIN") return true;
  if (role !== "FACULTY") return false;
  const ids = await facultyProgramClassIds(userId);
  return ids.includes(Number(programClassId));
}

module.exports = {
  facultyProgramClassIds,
  facultyMayEditProgramClass,
};

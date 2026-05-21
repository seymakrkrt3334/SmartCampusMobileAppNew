/* eslint-disable no-console */
const { facultyNameForEmail, parseFacLegacySerial, facultyNameForSerial } = require("./facultyDisplayNames");

/**
 * fac0001@fac.hku.local … hesaplarında tekrarlayan isimleri düzeltir; ders programındaki instructor alanını senkronlar.
 */
async function ensureFacultyUniqueNames(prisma) {
  const legacyFaculty = await prisma.user.findMany({
    where: {
      role: "FACULTY",
      email: { endsWith: "@fac.hku.local" },
    },
    select: { id: true, email: true, name: true },
    orderBy: { email: "asc" },
  });

  let updated = 0;
  for (const user of legacyFaculty) {
    const serial = parseFacLegacySerial(user.email);
    if (serial == null) continue;

    const newName = facultyNameForSerial(serial);
    if (!newName || newName === user.name) continue;

    await prisma.user.update({
      where: { id: user.id },
      data: { name: newName },
    });

    await prisma.courseScheduleEntry.updateMany({
      where: { instructorUserId: user.id },
      data: { instructor: newName },
    });

    updated += 1;
  }

  if (updated > 0) {
    console.log(`Seed: ${updated} akademisyen ismi benzersiz olacak şekilde güncellendi.`);
  }
  return updated;
}

module.exports = { ensureFacultyUniqueNames };

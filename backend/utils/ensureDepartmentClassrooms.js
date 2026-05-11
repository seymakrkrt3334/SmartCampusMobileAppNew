/**
 * Her bölüm için örnek derslik / lab / seminer kayıtları oluşturur.
 * Eski `departmentId` olmayan satırlar varsa tabloyu sıfırlayıp yeniden doldurur.
 * @param {import("@prisma/client").PrismaClient} prisma
 */
async function ensureDepartmentClassrooms(prisma) {
  const deptCount = await prisma.department.count();
  if (deptCount === 0) return;

  const orphan = await prisma.classroom.count({ where: { departmentId: null } });
  const linked = await prisma.classroom.count({ where: { departmentId: { not: null } } });
  if (orphan === 0 && linked > 0) return;

  await prisma.classroom.deleteMany({});

  const departments = await prisma.department.findMany({
    include: { faculty: true },
    orderBy: [{ id: "asc" }],
  });

  const rows = [];
  for (const d of departments) {
    const fac = d.faculty?.name || "Fakülte";
    const tag = `B${d.id}`;
    rows.push(
      {
        departmentId: d.id,
        building: `${fac} — derslik kanadı`,
        room: `${tag}-101`,
        info: `${d.name} teorik dersleri için. Akıllı tahta, projeksiyon, ses sistemi.`,
        capacity: 48,
        sortOrder: 1,
      },
      {
        departmentId: d.id,
        building: `${fac} — laboratuvar`,
        room: `${tag}-LAB`,
        info: `${d.name} uygulama ve laboratuvar çalışmaları; bilgisayar donanımı veya bölüme özel ekipman.`,
        capacity: 28,
        sortOrder: 2,
      },
      {
        departmentId: d.id,
        building: `Ortak seminer alanı`,
        room: `${tag}-SEM`,
        info: `${d.name} sunum, jüri ve seminer etkinlikleri için çok amaçlı salon.`,
        capacity: 64,
        sortOrder: 3,
      }
    );
  }

  if (rows.length) {
    await prisma.classroom.createMany({ data: rows });
  }
}

module.exports = { ensureDepartmentClassrooms };

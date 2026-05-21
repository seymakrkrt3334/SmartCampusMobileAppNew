/* eslint-disable no-console */
/**
 * Derslik isimlerini K-01..K-39 ile hizalar; eksik hoca/ders kodu doldurur.
 * Kullanım: node scripts/align-classrooms.js
 */
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const { PrismaClient } = require("@prisma/client");
const { ensureDenseCampusClassrooms } = require("../prisma/seedDenseClassrooms");
const { ensureEveryFacultyWeeklySchedule } = require("../prisma/seedFacultyPersonalSchedules");

const prisma = new PrismaClient();

async function main() {
  await ensureDenseCampusClassrooms(prisma);
  await ensureEveryFacultyWeeklySchedule(prisma);
  const demo = await prisma.user.updateMany({
    where: { email: "student@smartcampus.local" },
    data: { name: "Emre Kaya" },
  });
  console.log(`Demo öğrenci adı güncellendi (${demo.count} kayıt).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

/* eslint-disable no-console */
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const { PrismaClient } = require("@prisma/client");
const { ensureEveryFacultyWeeklySchedule } = require("../prisma/seedFacultyPersonalSchedules");

const prisma = new PrismaClient();

async function main() {
  await ensureEveryFacultyWeeklySchedule(prisma);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

/* eslint-disable no-console */
/**
 * Alıcı listesindeki tekrarlayan "Dr. Ahmet Yılmaz" isimlerini düzeltir.
 * Kullanım: node scripts/fix-faculty-names.js
 */
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const { PrismaClient } = require("@prisma/client");
const { ensureFacultyUniqueNames } = require("../utils/ensureFacultyUniqueNames");

const prisma = new PrismaClient();

async function main() {
  const n = await ensureFacultyUniqueNames(prisma);
  console.log(`Tamam: ${n} kullanıcı güncellendi.`);
  console.log("CSV için: npm run export-faculty");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

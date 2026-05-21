/* eslint-disable no-console */
/**
 * Tüm demo şifrelerini benzersiz formata günceller (tam seed beklemeden).
 * Kullanım: node scripts/free-port.js && node scripts/rehash-demo-passwords.js
 */
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const bcrypt = require("bcrypt");
const { PrismaClient } = require("@prisma/client");
const {
  studentPassword,
  facultyPasswordFromEmail,
  demoAdminPassword,
  demoStudentPassword,
  demoFacultyPassword,
} = require("../utils/demoPasswords");

const prisma = new PrismaClient();
const ROUNDS = 4;

async function main() {
  console.log("Şifreler güncelleniyor…");

  const adminHash = await bcrypt.hash(demoAdminPassword(), ROUNDS);
  await prisma.user.updateMany({
    where: { role: "ADMIN" },
    data: { password: adminHash },
  });
  await prisma.user.update({
    where: { email: "admin@smartcampus.local" },
    data: { password: adminHash },
  });

  const demos = [
    ["faculty@smartcampus.local", demoFacultyPassword()],
    ["faculty2@smartcampus.local", facultyPasswordFromEmail("faculty2@smartcampus.local")],
    ["faculty3@smartcampus.local", facultyPasswordFromEmail("faculty3@smartcampus.local")],
    ["faculty4@smartcampus.local", facultyPasswordFromEmail("faculty4@smartcampus.local")],
    ["student@smartcampus.local", demoStudentPassword()],
  ];
  for (const [email, pass] of demos) {
    const hash = await bcrypt.hash(pass, ROUNDS);
    await prisma.user.updateMany({ where: { email }, data: { password: hash } });
  }

  const faculty = await prisma.user.findMany({
    where: { role: "FACULTY" },
    select: { id: true, email: true },
  });
  let f = 0;
  for (const u of faculty) {
    const hash = await bcrypt.hash(facultyPasswordFromEmail(u.email), ROUNDS);
    await prisma.user.update({ where: { id: u.id }, data: { password: hash } });
    f += 1;
    if (f % 50 === 0) console.log(`  akademisyen ${f}/${faculty.length}`);
  }

  const students = await prisma.user.findMany({
    where: { role: "STUDENT" },
    select: { id: true, email: true, studentNumber: true },
  });
  let s = 0;
  for (const u of students) {
    let pass = demoStudentPassword();
    const m = String(u.email).match(/^ogr(\d{4})@bulk\.hku\.local$/i);
    if (m) pass = studentPassword(Number(m[1]));
    const hash = await bcrypt.hash(pass, ROUNDS);
    await prisma.user.update({ where: { id: u.id }, data: { password: hash } });
    s += 1;
    if (s % 100 === 0) console.log(`  öğrenci ${s}/${students.length}`);
  }

  console.log(`Tamam: ${faculty.length} akademisyen, ${students.length} öğrenci.`);
  console.log(`Örnek: student@smartcampus.local / ${demoStudentPassword()}`);
  console.log(`Örnek: ogr0001@bulk.hku.local / ${studentPassword(1)}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

/* eslint-disable no-console */
const path = require("path");
const fs = require("fs");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const { PrismaClient } = require("@prisma/client");
const { studentPassword, facultyPasswordFromEmail, passwordForLogin } = require("../utils/demoPasswords");

const prisma = new PrismaClient();

function csvEscape(value) {
  const s = String(value ?? "");
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

async function main() {
  const students = await prisma.user.findMany({
    where: { role: "STUDENT" },
    select: { name: true, email: true, studentNumber: true },
    orderBy: { id: "asc" },
  });

  const faculty = await prisma.user.findMany({
    where: { role: "FACULTY" },
    select: { name: true, email: true },
    orderBy: { email: "asc" },
  });

  const admins = await prisma.user.findMany({
    where: { role: "ADMIN" },
    select: { name: true, email: true },
    orderBy: { email: "asc" },
  });

  const lines = ["role,name,login,password"];

  for (const s of students) {
    const pass = passwordForLogin(s.email, "STUDENT");
    lines.push(["STUDENT", s.name, s.email, pass].map(csvEscape).join(","));
    if (s.studentNumber) {
      lines.push(["STUDENT", s.name, s.studentNumber, pass].map(csvEscape).join(","));
    }
  }
  for (const f of faculty) {
    const pass = facultyPasswordFromEmail(f.email);
    lines.push(["FACULTY", f.name, f.email, pass].map(csvEscape).join(","));
  }
  for (const a of admins) {
    const pass = facultyPasswordFromEmail(a.email);
    lines.push(["ADMIN", a.name, a.email, pass].map(csvEscape).join(","));
  }

  const outPath = path.join(__dirname, "..", "demo-accounts.csv");
  fs.writeFileSync(outPath, `${lines.join("\n")}\n`, "utf8");
  console.log(`Yazildi: ${outPath}`);
  console.log(`Ogrenci: ${students.length}, Akademisyen: ${faculty.length}, Admin: ${admins.length}`);
  console.log(`Ornek ogrenci: ogr0001@bulk.hku.local / ${studentPassword(1)}`);
  console.log(`Ornek akademisyen: faculty@smartcampus.local / ${facultyPasswordFromEmail("faculty@smartcampus.local")}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

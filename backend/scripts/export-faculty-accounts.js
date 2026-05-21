/* eslint-disable no-console */
const path = require("path");
const fs = require("fs");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const { PrismaClient } = require("@prisma/client");
const { facultyPasswordFromEmail } = require("../utils/demoPasswords");

const prisma = new PrismaClient();

function csvEscape(value) {
  const s = String(value ?? "");
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

async function main() {
  const faculty = await prisma.user.findMany({
    where: { role: "FACULTY" },
    select: { name: true, email: true },
    orderBy: { email: "asc" },
  });

  const lines = ["name,email,password"];
  for (const f of faculty) {
    const pass = facultyPasswordFromEmail(f.email);
    lines.push([f.name, f.email, pass].map(csvEscape).join(","));
  }

  const outPath = path.join(__dirname, "..", "faculty-accounts.csv");
  fs.writeFileSync(outPath, `${lines.join("\n")}\n`, "utf8");
  console.log(`Yazildi: ${outPath}`);
  console.log(`Toplam akademisyen: ${faculty.length}`);
  console.log("Ornekler:");
  for (const f of faculty.slice(0, 5)) {
    console.log(`  ${f.email} / ${facultyPasswordFromEmail(f.email)}`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

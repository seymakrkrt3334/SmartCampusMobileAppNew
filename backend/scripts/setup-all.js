/* eslint-disable no-console */
const { execSync } = require("child_process");
const path = require("path");

const root = path.join(__dirname, "..");

function run(cmd, label) {
  console.log(`\n>> ${label}\n   ${cmd}\n`);
  execSync(cmd, { cwd: root, stdio: "inherit", env: process.env });
}

async function main() {
  console.log("Smart Campus — ilk kurulum / guncelleme\n");
  run("npm install", "Bagimliliklar");
  run("npx prisma generate", "Prisma client");
  run("npx prisma db push", "Veritabani semasi");
  run("node prisma/seed.js", "Demo veriler (seed)");
  console.log("\nTamam. Backend: npm start\n");
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});

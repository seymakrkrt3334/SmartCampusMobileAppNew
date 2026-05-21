/* eslint-disable no-console */
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const { PrismaClient } = require("@prisma/client");
const { ensureDemoNotifications } = require("../prisma/seedDemoNotifications");

const prisma = new PrismaClient();

async function main() {
  await ensureDemoNotifications(prisma);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

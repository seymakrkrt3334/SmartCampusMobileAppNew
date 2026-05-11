/* eslint-disable no-console */
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();
prisma
  .$connect()
  .then(() => {
    console.log("Tamam: Veritabanına bağlanıldı.");
    process.exit(0);
  })
  .catch((e) => {
    console.error("Bağlantı hatası:", e.message);
    console.error("\n--- Ne yapmalısın ---");
    console.error("SQLite kullanıyorsan (.env file:./dev.db): npm run db:push && npm run db:seed");
    console.error("PostgreSQL kullanıyorsan: sunucu ayakta mı, DATABASE_URL doğru mu; Docker: npm run db:docker\n");
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

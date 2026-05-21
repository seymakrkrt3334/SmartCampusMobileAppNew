require("dotenv").config();

const http = require("http");
const path = require("path");
const express = require("express");
const cors = require("cors");
const authRoutes = require("./routes/authRoutes");
const feedbackRoutes = require("./routes/feedbackRoutes");
const announcementRoutes = require("./routes/announcementRoutes");
const eventRoutes = require("./routes/eventRoutes");
const scheduleRoutes = require("./routes/scheduleRoutes");
const academicRoutes = require("./routes/academicRoutes");
const campusRoutes = require("./routes/campusRoutes");
const aiRoutes = require("./routes/aiRoutes");
const { processDueAdminNotes } = require("./utils/adminNoteScheduler");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: "2mb" }));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

app.get("/", (req, res) => {
  return res.status(200).json({
    message: "Smart Campus API is running.",
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/feedback", feedbackRoutes);
app.use("/api/announcements", announcementRoutes);
app.use("/api/events", eventRoutes);
app.use("/api/schedule", scheduleRoutes);
app.use("/api/academic", academicRoutes);
app.use("/api/campus", campusRoutes);
app.use("/api/ai", aiRoutes);

function probeSmartCampusApi(port) {
  return new Promise((resolve) => {
    const req = http.get(`http://127.0.0.1:${port}/`, (res) => {
      let body = "";
      res.on("data", (chunk) => {
        body += chunk;
      });
      res.on("end", () => {
        try {
          const data = JSON.parse(body);
          resolve(
            res.statusCode === 200 &&
              typeof data.message === "string" &&
              data.message.includes("Smart Campus")
          );
        } catch {
          resolve(false);
        }
      });
    });
    req.on("error", () => resolve(false));
    req.setTimeout(2000, () => {
      req.destroy();
      resolve(false);
    });
  });
}

const server = app.listen(PORT, "0.0.0.0");
server.once("listening", () => {
  console.log(`Server is running on port ${PORT} (all interfaces)`);
  console.log(`Process PID: ${process.pid} — durdurmak için bu pencerede Ctrl+C`);
  setInterval(() => {
    processDueAdminNotes().catch(() => {});
  }, 30_000);
});
server.on("error", async (err) => {
  if (err.code === "EADDRINUSE") {
    const alreadyOurs = await probeSmartCampusApi(PORT);
    if (alreadyOurs) {
      console.log(`Backend zaten çalışıyor: http://localhost:${PORT}/`);
      console.log("Yeniden başlatmak için: npm run restart");
      process.exit(0);
    }
    console.error("Sunucu başlatılamadı:", err.message);
    console.error(
      `Port ${PORT} başka bir uygulama tarafından kullanılıyor. Çözüm: npm run restart — veya Görev Yöneticisi'nden ilgili node.exe'yi kapatın. Alternatif: .env içinde PORT=3002 ve mobile/.env içinde aynı port.`
    );
    process.exit(1);
    return;
  }
  console.error("Sunucu başlatılamadı:", err.message);
  process.exit(1);
});

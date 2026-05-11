require("dotenv").config();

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

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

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

const server = app.listen(PORT, "0.0.0.0");
server.once("listening", () => {
  console.log(`Server is running on port ${PORT} (all interfaces)`);
  console.log(`Process PID: ${process.pid} — durdurmak için bu pencerede Ctrl+C`);
});
server.on("error", (err) => {
  console.error("Sunucu başlatılamadı:", err.message);
  if (err.code === "EADDRINUSE") {
    console.error(
      `Port ${PORT} dolu. Çözüm: (1) Çalışan diğer backend penceresinde Ctrl+C, veya Görev Yöneticisi'nden eski node.exe'yi kapat. (2) .env içinde PORT=3002 yapıp mobilde EXPO_PUBLIC_API_URL portunu aynı yap.`
    );
  }
  process.exit(1);
});

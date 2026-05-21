const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

const listMyAlerts = async (req, res) => {
  try {
    const alerts = await prisma.facultyAlert.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: "desc" },
      take: 30,
    });
    const unreadCount = await prisma.facultyAlert.count({
      where: { userId: req.user.id, readAt: null },
    });
    return res.status(200).json({ alerts, unreadCount });
  } catch (error) {
    return res.status(500).json({ message: "Uyarılar yüklenemedi.", error: error.message });
  }
};

const markAlertRead = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const row = await prisma.facultyAlert.findFirst({
      where: { id, userId: req.user.id },
    });
    if (!row) {
      return res.status(404).json({ message: "Uyarı bulunamadı." });
    }
    await prisma.facultyAlert.update({
      where: { id },
      data: { readAt: new Date() },
    });
    return res.status(200).json({ message: "Okundu." });
  } catch (error) {
    return res.status(500).json({ message: "İşlem başarısız.", error: error.message });
  }
};

module.exports = { listMyAlerts, markAlertRead };

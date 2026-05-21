const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

const listMyNotifications = async (req, res) => {
  try {
    const alerts = await prisma.appNotification.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    const unreadCount = await prisma.appNotification.count({
      where: { userId: req.user.id, readAt: null },
    });
    return res.status(200).json({ notifications: alerts, unreadCount });
  } catch (error) {
    return res.status(500).json({ message: "Bildirimler yüklenemedi.", error: error.message });
  }
};

const markNotificationRead = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const row = await prisma.appNotification.findFirst({
      where: { id, userId: req.user.id },
    });
    if (!row) {
      return res.status(404).json({ message: "Bildirim bulunamadı." });
    }
    await prisma.appNotification.update({
      where: { id },
      data: { readAt: new Date() },
    });
    return res.status(200).json({ message: "Okundu." });
  } catch (error) {
    return res.status(500).json({ message: "İşlem başarısız.", error: error.message });
  }
};

const markAllNotificationsRead = async (req, res) => {
  try {
    const type = req.query.type ? String(req.query.type).trim() : null;
    await prisma.appNotification.updateMany({
      where: {
        userId: req.user.id,
        readAt: null,
        ...(type ? { type } : {}),
      },
      data: { readAt: new Date() },
    });
    return res.status(200).json({ message: "Okundu olarak işaretlendi." });
  } catch (error) {
    return res.status(500).json({ message: "İşlem başarısız.", error: error.message });
  }
};

module.exports = {
  listMyNotifications,
  markNotificationRead,
  markAllNotificationsRead,
};

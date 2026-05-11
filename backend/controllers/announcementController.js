const { PrismaClient } = require("@prisma/client");
const { sendAnnouncementNotification } = require("../services/notificationService");

const prisma = new PrismaClient();

const createAnnouncement = async (req, res) => {
  try {
    const { title, content, date, category } = req.body;
    const authorId = req.user.id;

    if (!title || !content || !date) {
      return res.status(400).json({
        message: "Title, content, and date are required.",
      });
    }

    const announcement = await prisma.announcement.create({
      data: {
        title,
        content,
        category: category || "General",
        date: new Date(date),
        authorId,
      },
      include: {
        author: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
          },
        },
      },
    });

    sendAnnouncementNotification({ title, content }).catch(() => {});

    return res.status(201).json({
      message: "Announcement created successfully.",
      announcement,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to create announcement.",
      error: error.message,
    });
  }
};

const getAnnouncements = async (req, res) => {
  try {
    const announcements = await prisma.announcement.findMany({
      include: {
        author: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return res.status(200).json({
      announcements,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to fetch announcements.",
      error: error.message,
    });
  }
};

const deleteAnnouncement = async (req, res) => {
  try {
    const announcementId = Number(req.params.id);

    if (!Number.isInteger(announcementId)) {
      return res.status(400).json({
        message: "Announcement id must be a valid number.",
      });
    }

    const existingAnnouncement = await prisma.announcement.findUnique({
      where: { id: announcementId },
    });

    if (!existingAnnouncement) {
      return res.status(404).json({
        message: "Announcement not found.",
      });
    }

    await prisma.announcement.delete({
      where: { id: announcementId },
    });

    return res.status(200).json({
      message: "Announcement deleted successfully.",
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to delete announcement.",
      error: error.message,
    });
  }
};

module.exports = {
  createAnnouncement,
  getAnnouncements,
  deleteAnnouncement,
};

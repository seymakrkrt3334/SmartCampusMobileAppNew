const { PrismaClient } = require("@prisma/client");
const { assertClassroomFree } = require("../utils/classroomAvailability");
const { notifyFacultyOnEventCreated } = require("../utils/facultyAlerts");

const prisma = new PrismaClient();

const createEvent = async (req, res) => {
  try {
    const { title, content, description, date, location, category } = req.body;
    const authorId = req.user.id;
    const normalizedContent = description || content;

    if (!title || !normalizedContent || !date) {
      return res.status(400).json({
        message: "Title, content, and date are required.",
      });
    }

    const roomCheck = await assertClassroomFree(prisma, {
      location: location || "Campus",
      date,
      timeSlot: req.body.timeSlot,
      dayOfWeek: req.body.dayOfWeek,
    });
    if (!roomCheck.ok) {
      return res.status(409).json({ message: roomCheck.message });
    }

    const event = await prisma.event.create({
      data: {
        title,
        content: normalizedContent,
        location: location || "Campus",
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

    notifyFacultyOnEventCreated(event).catch(() => {});

    return res.status(201).json({
      message: "Event created successfully.",
      event,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to create event.",
      error: error.message,
    });
  }
};

const getEvents = async (req, res) => {
  try {
    const events = await prisma.event.findMany({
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
      orderBy: { date: "asc" },
    });

    return res.status(200).json({
      events,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to fetch events.",
      error: error.message,
    });
  }
};

const deleteEvent = async (req, res) => {
  try {
    const eventId = Number(req.params.id);

    if (!Number.isInteger(eventId)) {
      return res.status(400).json({
        message: "Event id must be a valid number.",
      });
    }

    const existingEvent = await prisma.event.findUnique({
      where: { id: eventId },
    });

    if (!existingEvent) {
      return res.status(404).json({
        message: "Event not found.",
      });
    }

    await prisma.event.delete({
      where: { id: eventId },
    });

    return res.status(200).json({
      message: "Event deleted successfully.",
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to delete event.",
      error: error.message,
    });
  }
};

module.exports = {
  createEvent,
  getEvents,
  deleteEvent,
};

const { PrismaClient } = require("@prisma/client");
const { processDueAdminNotes } = require("../utils/adminNoteScheduler");

const prisma = new PrismaClient();

function parseScheduledAt(value) {
  const raw = String(value || "").trim();
  if (!raw) return null;
  const d = new Date(raw);
  if (!Number.isFinite(d.getTime())) return null;
  return d;
}

const listMyAdminNotes = async (req, res) => {
  try {
    await processDueAdminNotes();

    const notes = await prisma.adminDailyNote.findMany({
      where: { userId: req.user.id },
      orderBy: [{ scheduledAt: "asc" }, { id: "asc" }],
    });

    const now = Date.now();
    const upcoming = notes.filter((n) => !n.completedAt && new Date(n.scheduledAt).getTime() >= now);
    const nextNote = upcoming[0] || null;

    return res.status(200).json({ notes, nextNote });
  } catch (error) {
    return res.status(500).json({
      message: "Notlar alınamadı.",
      error: error.message,
    });
  }
};

const createAdminNote = async (req, res) => {
  try {
    const { title, body, scheduledAt } = req.body;
    const t = String(title || "").trim();
    if (!t) {
      return res.status(400).json({ message: "Başlık zorunludur." });
    }
    const when = parseScheduledAt(scheduledAt);
    if (!when) {
      return res.status(400).json({
        message: "Geçerli bir tarih/saat girin (ISO veya YYYY-MM-DDTHH:mm).",
      });
    }
    if (when.getTime() < Date.now() - 60_000) {
      return res.status(400).json({ message: "Zaman geçmişte olamaz." });
    }

    const note = await prisma.adminDailyNote.create({
      data: {
        userId: req.user.id,
        title: t.slice(0, 200),
        body: body ? String(body).trim().slice(0, 2000) : null,
        scheduledAt: when,
      },
    });

    return res.status(201).json({ note });
  } catch (error) {
    return res.status(500).json({
      message: "Not eklenemedi.",
      error: error.message,
    });
  }
};

const completeAdminNote = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const note = await prisma.adminDailyNote.findFirst({
      where: { id, userId: req.user.id },
    });
    if (!note) {
      return res.status(404).json({ message: "Not bulunamadı." });
    }
    const updated = await prisma.adminDailyNote.update({
      where: { id },
      data: { completedAt: new Date() },
    });
    return res.status(200).json({ note: updated });
  } catch (error) {
    return res.status(500).json({
      message: "Not güncellenemedi.",
      error: error.message,
    });
  }
};

const deleteAdminNote = async (req, res) => {
  try {
    const id = Number(req.params.id);
    const note = await prisma.adminDailyNote.findFirst({
      where: { id, userId: req.user.id },
    });
    if (!note) {
      return res.status(404).json({ message: "Not bulunamadı." });
    }
    await prisma.adminDailyNote.delete({ where: { id } });
    return res.status(200).json({ message: "Not silindi." });
  } catch (error) {
    return res.status(500).json({
      message: "Not silinemedi.",
      error: error.message,
    });
  }
};

module.exports = {
  listMyAdminNotes,
  createAdminNote,
  completeAdminNote,
  deleteAdminNote,
};

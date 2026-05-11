const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

const listCampusGuides = async (_req, res) => {
  try {
    const guides = await prisma.campusGuide.findMany({
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    });
    return res.status(200).json({ guides });
  } catch (error) {
    console.error("listCampusGuides", error);
    return res.status(500).json({ message: "Kampüs rehberi yüklenemedi." });
  }
};

const createCampusGuide = async (req, res) => {
  try {
    const title = String(req.body?.title || "").trim();
    const content = String(req.body?.content || "").trim();
    const sortOrder = Number(req.body?.sortOrder);
    if (!title) {
      return res.status(400).json({ message: "Başlık zorunlu." });
    }
    const row = await prisma.campusGuide.create({
      data: {
        title,
        content,
        sortOrder: Number.isFinite(sortOrder) ? sortOrder : 0,
      },
    });
    return res.status(201).json({ guide: row });
  } catch (error) {
    console.error("createCampusGuide", error);
    return res.status(500).json({ message: "Madde eklenemedi." });
  }
};

const updateCampusGuide = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      return res.status(400).json({ message: "Geçersiz id." });
    }
    const data = {};
    if (req.body?.title != null) {
      const title = String(req.body.title).trim();
      if (!title) return res.status(400).json({ message: "Başlık boş olamaz." });
      data.title = title;
    }
    if (req.body?.content != null) {
      data.content = String(req.body.content).trim();
    }
    if (req.body?.sortOrder != null) {
      const sortOrder = Number(req.body.sortOrder);
      if (Number.isFinite(sortOrder)) data.sortOrder = sortOrder;
    }
    const row = await prisma.campusGuide.update({
      where: { id },
      data,
    });
    return res.status(200).json({ guide: row });
  } catch (error) {
    if (error?.code === "P2025") {
      return res.status(404).json({ message: "Kayıt bulunamadı." });
    }
    console.error("updateCampusGuide", error);
    return res.status(500).json({ message: "Güncellenemedi." });
  }
};

function istanbulDateKey(d = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

function parseMenuDateKey(key) {
  const s = String(key || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const [y, m, d] = s.split("-").map(Number);
  if (!y || m < 1 || m > 12 || d < 1 || d > 31) return null;
  return new Date(Date.UTC(y, m - 1, d, 12, 0, 0, 0));
}

const getMealToday = async (_req, res) => {
  try {
    const key = istanbulDateKey();
    const menuDate = parseMenuDateKey(key);
    const row = await prisma.campusDailyMenu.findUnique({ where: { menuDate } });
    return res.status(200).json({
      dateKey: key,
      menu: row ? { content: row.content, updatedAt: row.updatedAt } : null,
    });
  } catch (error) {
    console.error("getMealToday", error);
    return res.status(500).json({ message: "Menü yüklenemedi." });
  }
};

const upsertMealByDate = async (req, res) => {
  try {
    const dateKey = String(req.body?.date || "").trim() || istanbulDateKey();
    const menuDate = parseMenuDateKey(dateKey);
    if (!menuDate) {
      return res.status(400).json({ message: "Tarih YYYY-MM-DD formatında olmalıdır." });
    }
    const content = String(req.body?.content ?? "").trim();
    if (!content) {
      return res.status(400).json({ message: "Menü metni zorunludur." });
    }
    if (content.length > 8000) {
      return res.status(400).json({ message: "Menü metni çok uzun." });
    }
    const row = await prisma.campusDailyMenu.upsert({
      where: { menuDate },
      create: { menuDate, content },
      update: { content },
    });
    return res.status(200).json({ menu: row });
  } catch (error) {
    console.error("upsertMealByDate", error);
    return res.status(500).json({ message: "Menü kaydedilemedi." });
  }
};

const deleteCampusGuide = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      return res.status(400).json({ message: "Geçersiz id." });
    }
    await prisma.campusGuide.delete({ where: { id } });
    return res.status(200).json({ ok: true });
  } catch (error) {
    if (error?.code === "P2025") {
      return res.status(404).json({ message: "Kayıt bulunamadı." });
    }
    console.error("deleteCampusGuide", error);
    return res.status(500).json({ message: "Silinemedi." });
  }
};

module.exports = {
  listCampusGuides,
  createCampusGuide,
  updateCampusGuide,
  deleteCampusGuide,
  getMealToday,
  upsertMealByDate,
};

const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function getUserByEmailForAuth(email) {
  return prisma.user.findUnique({
    where: { email },
    select: { id: true, name: true, email: true, password: true, role: true },
  });
}

/** Öğrenci numarası (HKU-000001 vb.) ile giriş; birkaç yazım varyantı dener (SQLite uyumlu). */
async function getUserByStudentNumberForAuth(studentNumber) {
  const sn = String(studentNumber).trim();
  if (!sn) return null;
  const candidates = [...new Set([sn, sn.toUpperCase(), sn.toLowerCase()])];
  for (const c of candidates) {
    const row = await prisma.user.findFirst({
      where: { studentNumber: c },
      select: { id: true, name: true, email: true, password: true, role: true },
    });
    if (row) return row;
  }
  return null;
}

/** Giriş cevabı için; iç içe programClass sorgusu bazen DB tutarsızlığında hata verir — o zaman düz alanlarla döner. */
async function loadUserProfileForLogin(userId) {
  const uid = Number(userId);
  if (!Number.isFinite(uid) || uid < 1) {
    return null;
  }
  try {
    return await getUserProfileById(uid);
  } catch (e) {
    console.error("loadUserProfileForLogin:nested", e?.message || e);
    return prisma.user.findUnique({
      where: { id: uid },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        avatarUrl: true,
        studentNumber: true,
        programClassId: true,
        advisorUserId: true,
        advisor: {
          select: { id: true, name: true, email: true, role: true },
        },
      },
    });
  }
}

async function getUserProfileById(userId) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      avatarUrl: true,
      studentNumber: true,
      createdAt: true,
      programClassId: true,
      advisorUserId: true,
      advisor: {
        select: { id: true, name: true, email: true, role: true },
      },
      programClass: {
        select: {
          id: true,
          classYear: true,
          department: {
            select: {
              id: true,
              name: true,
              programDurationYears: true,
              faculty: { select: { id: true, name: true } },
            },
          },
        },
      },
    },
  });
}

const getRegisterCatalog = async (_req, res) => {
  try {
    const faculties = await prisma.faculty.findMany({
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      select: {
        id: true,
        name: true,
        departments: {
          orderBy: { name: "asc" },
          select: {
            id: true,
            name: true,
            programDurationYears: true,
            programClasses: {
              orderBy: { classYear: "asc" },
              select: { id: true, classYear: true },
            },
          },
        },
      },
    });
    return res.status(200).json({ faculties });
  } catch (error) {
    return res.status(500).json({
      message: "Kayıt kataloğu yüklenemedi.",
      error: error.message,
    });
  }
};

const registerStudent = async (req, res) => {
  try {
    const { name, email, password, programClassId } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        message: "Ad, e-posta ve şifre zorunludur.",
      });
    }

    const pcId = Number(programClassId);
    if (!Number.isFinite(pcId) || pcId < 1) {
      return res.status(400).json({
        message: "Kayıt için fakülte / bölüm / sınıf seçimi zorunludur (programClassId).",
      });
    }

    const programClass = await prisma.programClass.findUnique({
      where: { id: pcId },
      select: {
        id: true,
        classYear: true,
        department: {
          select: {
            id: true,
            name: true,
            programDurationYears: true,
            faculty: { select: { id: true, name: true } },
          },
        },
      },
    });

    if (!programClass) {
      return res.status(404).json({ message: "Seçilen sınıf bulunamadı." });
    }

    const normalizedEmail = String(email).trim().toLowerCase();

    const existingUser = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (existingUser) {
      return res.status(409).json({
        message: "Bu e-posta ile zaten kayıt var.",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: {
        name: String(name).trim(),
        email: normalizedEmail,
        password: hashedPassword,
        role: "STUDENT",
        programClassId: pcId,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        programClassId: true,
        programClass: {
          select: {
            id: true,
            classYear: true,
            department: {
              select: {
                name: true,
                programDurationYears: true,
                faculty: { select: { name: true } },
              },
            },
          },
        },
      },
    });

    return res.status(201).json({
      message: "Öğrenci kaydı tamam. Ders programınız seçtiğiniz sınıfa göre yüklenir.",
      user,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Kayıt başarısız.",
      error: error.message,
    });
  }
};

const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        message: "E-posta veya öğrenci numarası ve şifre zorunludur.",
      });
    }

    const loginId = String(email).trim();
    const plainPassword = String(password).replace(/^\uFEFF/, "").trim();

    let user = null;
    if (loginId.includes("@")) {
      user = await getUserByEmailForAuth(loginId.toLowerCase());
    } else {
      user = await getUserByStudentNumberForAuth(loginId);
      if (!user) {
        user = await getUserByEmailForAuth(loginId.toLowerCase());
      }
    }

    if (!user) {
      return res.status(401).json({
        message: "Geçersiz kullanıcı adı veya şifre.",
      });
    }

    const isPasswordCorrect = await bcrypt.compare(plainPassword, user.password);

    if (!isPasswordCorrect) {
      return res.status(401).json({
        message: "Geçersiz kullanıcı adı veya şifre.",
      });
    }

    if (!process.env.JWT_SECRET) {
      return res.status(500).json({
        message: "Server misconfiguration: JWT_SECRET is missing.",
      });
    }

    const roleForToken =
      typeof user.role === "string" ? user.role : String(user.role ?? "STUDENT");

    const uid = Number(user.id);
    if (!Number.isFinite(uid) || uid < 1) {
      return res.status(500).json({
        message: "Giriş işlenemedi.",
        error: "Geçersiz kullanıcı kimliği.",
      });
    }

    const token = jwt.sign(
      {
        id: uid,
        role: roleForToken,
      },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    const profile = await loadUserProfileForLogin(uid);
    if (!profile) {
      return res.status(500).json({
        message: "Giriş işlenemedi.",
        error: "Profil bulunamadı.",
      });
    }

    return res.status(200).json({
      message: "Login successful.",
      token,
      user: {
        id: profile.id,
        name: profile.name,
        email: profile.email,
        role: roleForToken,
        avatarUrl: profile.avatarUrl,
        studentNumber: profile.studentNumber,
        programClassId: profile.programClassId,
        advisorUserId: profile.advisorUserId,
        advisor: profile.advisor,
      },
    });
  } catch (error) {
    console.error("login", error);
    const raw = error?.message || String(error);
    let message = "Giriş işlenemedi.";
    let detail = raw;
    if (/Can't reach database|P1001|ECONNREFUSED|connect ECONNREFUSED/i.test(raw)) {
      message = "Veritabanına bağlanılamıyor.";
      detail =
        "PostgreSQL çalışmıyor olabilir. backend/.env içindeki DATABASE_URL’i kontrol edin. Docker ile: backend klasöründe npm run db:docker sonra npm run db:push";
    }
    return res.status(500).json({
      message,
      error: detail,
    });
  }
};

const me = async (req, res) => {
  try {
    const user = await getUserProfileById(req.user.id);

    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }

    const role =
      typeof user.role === "string" ? user.role : String(user.role ?? "STUDENT");

    return res.status(200).json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role,
        avatarUrl: user.avatarUrl,
        studentNumber: user.studentNumber,
        createdAt: user.createdAt,
        programClassId: user.programClassId,
        programClass: user.programClass,
        advisorUserId: user.advisorUserId,
        advisor: user.advisor,
      },
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to load profile.",
      error: error.message,
    });
  }
};

const patchMyProfile = async (req, res) => {
  try {
    const { avatarUrl } = req.body;
    if (avatarUrl === undefined) {
      return res.status(400).json({
        message: "avatarUrl gerekli (boş string veya null ile fotoğraf silinir).",
      });
    }
    let next = null;
    if (avatarUrl !== null && String(avatarUrl).trim() !== "") {
      const v = String(avatarUrl).trim();
      if (v.length > 2048) {
        return res.status(400).json({ message: "Avatar adresi çok uzun." });
      }
      if (!/^https:\/\//i.test(v)) {
        return res.status(400).json({ message: "Avatar yalnızca https:// ile başlayan bir adres olabilir." });
      }
      next = v;
    }
    await prisma.user.update({
      where: { id: req.user.id },
      data: { avatarUrl: next },
    });
    const user = await getUserProfileById(req.user.id);
    return res.status(200).json({ user });
  } catch (error) {
    return res.status(500).json({
      message: "Profil güncellenemedi.",
      error: error.message,
    });
  }
};

module.exports = {
  getRegisterCatalog,
  registerStudent,
  login,
  me,
  patchMyProfile,
};

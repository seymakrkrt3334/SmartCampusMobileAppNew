const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { PrismaClient } = require("@prisma/client");
const {
  validateEmail,
  validatePassword,
  validateName,
  validateLoginIdentifier,
} = require("../utils/validators");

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

    const nameCheck = validateName(name);
    if (!nameCheck.ok) {
      return res.status(400).json({ message: nameCheck.message });
    }
    const emailCheck = validateEmail(email);
    if (!emailCheck.ok) {
      return res.status(400).json({ message: emailCheck.message });
    }
    const passwordCheck = validatePassword(password);
    if (!passwordCheck.ok) {
      return res.status(400).json({ message: passwordCheck.message });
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

    const normalizedEmail = emailCheck.value;

    const existingUser = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (existingUser) {
      return res.status(409).json({
        message: "Bu e-posta ile zaten kayıt var.",
      });
    }

    const hashedPassword = await bcrypt.hash(passwordCheck.value, 10);

    const user = await prisma.user.create({
      data: {
        name: nameCheck.value,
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
    const { email, password, staffMode } = req.body;

    const idCheck = validateLoginIdentifier(email, { staffMode: Boolean(staffMode) });
    if (!idCheck.ok) {
      return res.status(400).json({ message: idCheck.message });
    }

    const passwordCheck = validatePassword(password);
    if (!passwordCheck.ok) {
      return res.status(400).json({ message: passwordCheck.message });
    }

    const loginField = idCheck.loginField;
    const plainPassword = passwordCheck.value;

    let user = null;
    if (idCheck.kind === "email") {
      user = await getUserByEmailForAuth(loginField);
    } else {
      user = await getUserByStudentNumberForAuth(loginField);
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
        "backend/.env içinde DATABASE_URL=file:./dev.db olmalı. Ardından: npm run setup && npm run db:seed";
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
      const isDataImage = /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(v);
      const isHttps = /^https:\/\//i.test(v);
      const isHttpDev = /^http:\/\//i.test(v);
      const isUploadPath = /^\/uploads\//i.test(v);
      if (!isDataImage && !isHttps && !isHttpDev && !isUploadPath) {
        return res.status(400).json({
          message: "Geçersiz avatar: https adresi veya uygulamadan yüklenen fotoğraf kullanın.",
        });
      }
      const maxLen = isDataImage ? 500000 : 2048;
      if (v.length > maxLen) {
        return res.status(400).json({
          message: isDataImage ? "Fotoğraf çok büyük. Daha küçük bir görsel seçin." : "Avatar adresi çok uzun.",
        });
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

function publicBaseUrl(req) {
  const fromEnv = process.env.PUBLIC_API_URL || process.env.API_PUBLIC_URL;
  if (fromEnv) return String(fromEnv).replace(/\/$/, "");
  const host = req.get("host");
  return `${req.protocol}://${host}`;
}

/** Multipart: alan adı `avatar` — dosya uploads/avatars/ altına yazılır. */
const uploadMyAvatarFile = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "Dosya gerekli (alan adı: avatar)." });
    }
    const base = publicBaseUrl(req);
    const avatarUrl = `${base}/uploads/avatars/${req.file.filename}`;
    await prisma.user.update({
      where: { id: req.user.id },
      data: { avatarUrl },
    });
    const user = await getUserProfileById(req.user.id);
    return res.status(200).json({
      message: "Profil fotoğrafı yüklendi.",
      user,
      avatarUrl,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Profil fotoğrafı yüklenemedi.",
      error: error.message,
    });
  }
};

const registerPushToken = async (req, res) => {
  try {
    const { token, platform } = req.body;
    const pushToken = String(token || "").trim();
    if (!pushToken.startsWith("ExponentPushToken[") && !pushToken.startsWith("ExpoPushToken[")) {
      return res.status(400).json({ message: "Geçersiz Expo push token." });
    }

    await prisma.pushDeviceToken.upsert({
      where: { token: pushToken },
      create: {
        userId: req.user.id,
        token: pushToken,
        platform: platform ? String(platform).slice(0, 20) : null,
      },
      update: {
        userId: req.user.id,
        platform: platform ? String(platform).slice(0, 20) : null,
      },
    });

    return res.status(200).json({ message: "Push token kaydedildi." });
  } catch (error) {
    return res.status(500).json({
      message: "Push token kaydedilemedi.",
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
  uploadMyAvatarFile,
  registerPushToken,
};

const path = require("path");
const fs = require("fs");
const multer = require("multer");

const avatarsDir = path.join(__dirname, "..", "uploads", "avatars");
fs.mkdirSync(avatarsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, avatarsDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || "") || ".jpg";
    const safeExt = [".jpg", ".jpeg", ".png", ".webp"].includes(ext.toLowerCase()) ? ext : ".jpg";
    cb(null, `user-${req.user.id}${safeExt}`);
  },
});

const uploadAvatar = multer({
  storage,
  limits: { fileSize: 3 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const mime = String(file.mimetype || "").toLowerCase();
    const ext = path.extname(file.originalname || "").toLowerCase();
    const mimeOk = /^image\/(jpeg|jpg|png|webp)$/i.test(mime);
    const extOk = [".jpg", ".jpeg", ".png", ".webp"].includes(ext);
    // Android/React Native bazen application/octet-stream gönderir
    const genericOk = !mime || mime === "application/octet-stream";
    if (mimeOk || extOk || genericOk) {
      cb(null, true);
      return;
    }
    cb(new Error("Yalnızca JPEG, PNG veya WebP yüklenebilir."));
  },
});

module.exports = { uploadAvatar, avatarsDir };

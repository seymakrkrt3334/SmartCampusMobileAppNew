const express = require("express");
const {
  getRegisterCatalog,
  registerStudent,
  login,
  me,
  patchMyProfile,
  uploadMyAvatarFile,
  registerPushToken,
} = require("../controllers/authController");
const { authenticate, authorizeRoles } = require("../middleware/authMiddleware");
const { uploadAvatar } = require("../middleware/uploadAvatar");
const { antiBot } = require("../middleware/antiBot");
const { rateLimitAuth } = require("../middleware/rateLimitAuth");

const router = express.Router();

router.get("/register/catalog", getRegisterCatalog);
router.post("/register", rateLimitAuth({ maxAttempts: 8 }), antiBot, registerStudent);
router.post("/login", rateLimitAuth({ maxAttempts: 15 }), antiBot, login);
router.get("/me", authenticate, me);
router.patch("/me/profile", authenticate, patchMyProfile);
router.post("/me/avatar", authenticate, (req, res, next) => {
  uploadAvatar.single("avatar")(req, res, (err) => {
    if (err) {
      return res.status(400).json({ message: err.message || "Dosya yüklenemedi." });
    }
    next();
  });
}, uploadMyAvatarFile);
router.post("/push-token", authenticate, registerPushToken);

// Example protected route for ADMIN users.
router.get("/admin-only", authenticate, authorizeRoles("ADMIN"), (req, res) => {
  return res.status(200).json({
    message: "Welcome admin.",
  });
});

module.exports = router;

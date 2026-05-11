const express = require("express");
const {
  getRegisterCatalog,
  registerStudent,
  login,
  me,
  patchMyProfile,
} = require("../controllers/authController");
const { authenticate, authorizeRoles } = require("../middleware/authMiddleware");

const router = express.Router();

router.get("/register/catalog", getRegisterCatalog);
router.post("/register", registerStudent);
router.post("/login", login);
router.get("/me", authenticate, me);
router.patch("/me/profile", authenticate, patchMyProfile);

// Example protected route for ADMIN users.
router.get("/admin-only", authenticate, authorizeRoles("ADMIN"), (req, res) => {
  return res.status(200).json({
    message: "Welcome admin.",
  });
});

module.exports = router;

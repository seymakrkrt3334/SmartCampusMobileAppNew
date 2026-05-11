const express = require("express");
const {
  listCampusGuides,
  createCampusGuide,
  updateCampusGuide,
  deleteCampusGuide,
  getMealToday,
  upsertMealByDate,
} = require("../controllers/campusController");
const { authenticate, authorizeRoles } = require("../middleware/authMiddleware");

const router = express.Router();

router.get("/guides", authenticate, listCampusGuides);
router.post("/guides", authenticate, authorizeRoles("ADMIN"), createCampusGuide);
router.patch("/guides/:id", authenticate, authorizeRoles("ADMIN"), updateCampusGuide);
router.delete("/guides/:id", authenticate, authorizeRoles("ADMIN"), deleteCampusGuide);

router.get("/meals/today", authenticate, getMealToday);
router.put("/meals/day", authenticate, authorizeRoles("ADMIN"), upsertMealByDate);

module.exports = router;

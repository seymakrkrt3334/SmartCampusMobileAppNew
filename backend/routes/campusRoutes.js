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
const { listMyAlerts, markAlertRead } = require("../controllers/facultyAlertController");
const {
  listMyNotifications,
  markNotificationRead,
  markAllNotificationsRead,
} = require("../controllers/notificationController");
const {
  listMyAdminNotes,
  createAdminNote,
  completeAdminNote,
  deleteAdminNote,
} = require("../controllers/adminNoteController");

const router = express.Router();

router.get("/alerts/faculty", authenticate, authorizeRoles("FACULTY", "ADMIN"), listMyAlerts);
router.patch("/alerts/faculty/:id/read", authenticate, authorizeRoles("FACULTY", "ADMIN"), markAlertRead);

router.get("/notifications", authenticate, listMyNotifications);
router.patch("/notifications/read-all", authenticate, markAllNotificationsRead);
router.patch("/notifications/:id/read", authenticate, markNotificationRead);

router.get("/guides", authenticate, listCampusGuides);
router.post("/guides", authenticate, authorizeRoles("ADMIN"), createCampusGuide);
router.patch("/guides/:id", authenticate, authorizeRoles("ADMIN"), updateCampusGuide);
router.delete("/guides/:id", authenticate, authorizeRoles("ADMIN"), deleteCampusGuide);

router.get("/meals/today", authenticate, getMealToday);
router.put("/meals/day", authenticate, authorizeRoles("ADMIN"), upsertMealByDate);

router.get("/admin-notes", authenticate, authorizeRoles("ADMIN"), listMyAdminNotes);
router.post("/admin-notes", authenticate, authorizeRoles("ADMIN"), createAdminNote);
router.patch("/admin-notes/:id/complete", authenticate, authorizeRoles("ADMIN"), completeAdminNote);
router.delete("/admin-notes/:id", authenticate, authorizeRoles("ADMIN"), deleteAdminNote);

module.exports = router;

const express = require("express");
const {
  createAnnouncement,
  getAnnouncements,
  getAnnouncementAudienceOptions,
  deleteAnnouncement,
} = require("../controllers/announcementController");
const { authenticate, authorizeRoles } = require("../middleware/authMiddleware");

const router = express.Router();

router.post("/", authenticate, authorizeRoles("ADMIN", "FACULTY"), createAnnouncement);
router.get(
  "/audience-options",
  authenticate,
  authorizeRoles("ADMIN", "FACULTY"),
  getAnnouncementAudienceOptions
);
router.get(
  "/",
  authenticate,
  authorizeRoles("ADMIN", "FACULTY", "STUDENT"),
  getAnnouncements
);
router.delete("/:id", authenticate, authorizeRoles("ADMIN", "FACULTY"), deleteAnnouncement);

module.exports = router;

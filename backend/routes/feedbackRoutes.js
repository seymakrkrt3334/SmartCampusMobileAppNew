const express = require("express");
const {
  createFeedback,
  replyToFeedback,
  getRecipientOptions,
  getUnreadFeedbackCount,
  getMyFeedbacks,
  getAllFeedbacks,
  updateFeedbackStatus,
} = require("../controllers/feedbackController");
const { authenticate, authorizeRoles } = require("../middleware/authMiddleware");

const router = express.Router();

router.get("/recipients", authenticate, getRecipientOptions);
router.get("/unread-count", authenticate, getUnreadFeedbackCount);
router.post("/reply", authenticate, replyToFeedback);
router.post("/", authenticate, createFeedback);
router.get("/my", authenticate, getMyFeedbacks);
router.get("/all", authenticate, authorizeRoles("ADMIN"), getAllFeedbacks);
router.put(
  "/:id/status",
  authenticate,
  authorizeRoles("ADMIN"),
  updateFeedbackStatus
);

module.exports = router;

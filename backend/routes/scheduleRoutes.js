const express = require("express");
const {
  getClassrooms,
  getClassroomsStatus,
  getSchedule,
} = require("../controllers/scheduleController");
const { authenticate } = require("../middleware/authMiddleware");

const router = express.Router();

router.get("/", authenticate, getSchedule);
router.get("/classrooms/all", authenticate, getClassrooms);
router.get("/classrooms/status", authenticate, getClassroomsStatus);

module.exports = router;

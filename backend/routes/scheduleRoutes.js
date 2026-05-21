const express = require("express");
const {
  getAvailableClassrooms,
  getClassrooms,
  getClassroomsStatus,
  getSchedule,
  cancelScheduleEntry,
  advanceSimulatedTime,
} = require("../controllers/scheduleController");
const { authenticate, authorizeRoles } = require("../middleware/authMiddleware");
const router = express.Router();

router.get("/", authenticate, getSchedule);
router.get("/classrooms/all", authenticate, getClassrooms);
router.get("/classrooms/status", authenticate, getClassroomsStatus);
router.get("/classrooms/available", authenticate, getAvailableClassrooms);
router.post("/entry/:id/cancel", authenticate, authorizeRoles("FACULTY", "ADMIN"), cancelScheduleEntry);
router.post("/dev/advance-time", authenticate, authorizeRoles("FACULTY", "ADMIN"), advanceSimulatedTime);

module.exports = router;

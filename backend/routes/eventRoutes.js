const express = require("express");
const { createEvent, getEvents, deleteEvent } = require("../controllers/eventController");
const { authenticate, authorizeRoles } = require("../middleware/authMiddleware");

const router = express.Router();

router.post("/", authenticate, authorizeRoles("ADMIN", "FACULTY"), createEvent);
router.get("/", authenticate, authorizeRoles("ADMIN", "FACULTY", "STUDENT"), getEvents);
router.delete("/:id", authenticate, authorizeRoles("ADMIN", "FACULTY"), deleteEvent);

module.exports = router;

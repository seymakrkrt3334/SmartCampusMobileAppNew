const express = require("express");
const { chatCompletion } = require("../controllers/aiController");
const { authenticate } = require("../middleware/authMiddleware");

const router = express.Router();

router.post("/chat", authenticate, chatCompletion);

module.exports = router;

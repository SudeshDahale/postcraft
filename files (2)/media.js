// routes/media.js
const express = require("express");
const router = express.Router();
const { generateImage } = require("../services/videoGenerator");
const { logUsage } = require("../db/database");
const { requireAuth } = require("../middleware/auth");

router.post("/image", requireAuth, async (req, res) => {
  try {
    const { prompt } = req.body;
    if (!prompt) return res.status(400).json({ error: "prompt required." });
    const url = await generateImage(req.user.id, prompt);
    logUsage(req.user.id, "generate_image");
    res.json({ url });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;

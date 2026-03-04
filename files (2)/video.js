// routes/video.js
const express = require("express");
const router = express.Router();
const { generateVideoFromPrompt } = require("../services/videoGenerator");
const { logUsage } = require("../db/database");
const { requireAuth } = require("../middleware/auth");

router.post("/generate", requireAuth, async (req, res) => {
  try {
    const { prompt, style } = req.body;
    if (!prompt) return res.status(400).json({ error: "prompt required." });
    const videoUrl = await generateVideoFromPrompt(req.user.id, prompt, style || "");
    logUsage(req.user.id, "generate_video");
    res.json({ success: true, videoUrl });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;

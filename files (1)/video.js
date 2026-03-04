// routes/video.js
// Video generation endpoints via fal.ai

const express = require("express");
const router = express.Router();
const { generateVideoFromPrompt, generateVideoFromImage } = require("../services/videoGenerator");

// POST /video/generate
// Body: { prompt, style?, mode: "text" | "image", imageUrl? }
router.post("/generate", async (req, res) => {
  try {
    const { prompt, style, mode = "text", imageUrl } = req.body;

    if (!prompt) return res.status(400).json({ error: "prompt is required." });

    let videoUrl;

    if (mode === "image" && imageUrl) {
      videoUrl = await generateVideoFromImage(imageUrl, prompt);
    } else {
      videoUrl = await generateVideoFromPrompt(prompt, style || "");
    }

    res.json({ success: true, videoUrl });
  } catch (err) {
    console.error("[Video] Generation failed:", err.message);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

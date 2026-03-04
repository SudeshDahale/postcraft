// routes/media.js
// Image generation proxy — fal.ai key stays server-side.

const express = require("express");
const router = express.Router();
const axios = require("axios");
const { getConfig } = require("../db/database");

// POST /media/image
// Body: { prompt }
router.post("/image", async (req, res) => {
  try {
    const falKey = getConfig("FAL_API_KEY");
    if (!falKey) {
      return res.status(400).json({ error: "fal.ai API key not configured. Please save it in Settings." });
    }

    const { prompt } = req.body;
    if (!prompt) return res.status(400).json({ error: "prompt is required." });

    const response = await axios.post(
      "https://fal.run/fal-ai/flux/schnell",
      {
        prompt,
        image_size: "square_hd",
        num_images: 1,
        num_inference_steps: 4,
      },
      {
        headers: {
          Authorization: `Key ${falKey}`,
          "Content-Type": "application/json",
        },
        timeout: 60000,
      }
    );

    const url = response.data?.images?.[0]?.url;
    if (!url) throw new Error("fal.ai did not return an image URL.");

    res.json({ url });
  } catch (err) {
    const msg = err.response?.data?.message || err.response?.data?.detail || err.message;
    console.error("[Media] Image gen error:", msg);
    res.status(500).json({ error: msg });
  }
});

module.exports = router;

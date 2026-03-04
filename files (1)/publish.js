// routes/publish.js
// Immediate publish endpoint. Dispatches to platform services.

const express = require("express");
const router = express.Router();
const instagram = require("../services/instagram");
const linkedin = require("../services/linkedin");
const twitter = require("../services/twitter");

// POST /publish
// Body: { platforms: ["instagram", "linkedin", "twitter"], imageUrl, videoUrl, captions, mediaType }
router.post("/", async (req, res) => {
  try {
    const { platforms, imageUrl, videoUrl, captions, mediaType = "image" } = req.body;

    if (!platforms || !Array.isArray(platforms) || platforms.length === 0) {
      return res.status(400).json({ error: "At least one platform must be selected." });
    }

    const mediaUrl = mediaType === "video" ? videoUrl : imageUrl;
    if (!mediaUrl) {
      return res.status(400).json({ error: `${mediaType === "video" ? "videoUrl" : "imageUrl"} is required.` });
    }

    const results = {};
    const errors = {};

    for (const platform of platforms) {
      try {
        const caption = captions?.[platform] || captions?.instagram || "";

        if (platform === "instagram") {
          results.instagram = await instagram.publish(mediaUrl, caption, mediaType);
        } else if (platform === "linkedin") {
          results.linkedin = await linkedin.publish(mediaUrl, caption);
        } else if (platform === "twitter") {
          results.twitter = await twitter.publish(mediaUrl, caption);
        }
      } catch (err) {
        console.error(`[Publish] Error posting to ${platform}:`, err.message);
        errors[platform] = err.message;
      }
    }

    const succeeded = Object.keys(results);
    const failed = Object.keys(errors);

    if (succeeded.length === 0) {
      return res.status(500).json({ error: "All platforms failed to publish.", errors });
    }

    res.json({ success: true, posted: succeeded, failed, errors: failed.length ? errors : undefined });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

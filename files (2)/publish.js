// routes/publish.js
const express = require("express");
const router = express.Router();
const instagram = require("../services/instagram");
const linkedin = require("../services/linkedin");
const twitter = require("../services/twitter");
const { logUsage } = require("../db/database");
const { requireAuth } = require("../middleware/auth");

router.post("/", requireAuth, async (req, res) => {
  try {
    const { platforms, imageUrl, videoUrl, captions, mediaType = "image" } = req.body;
    if (!platforms?.length) return res.status(400).json({ error: "Select at least one platform." });
    const mediaUrl = mediaType === "video" ? videoUrl : imageUrl;
    if (!mediaUrl) return res.status(400).json({ error: "Media URL is required." });

    const results = {}, errors = {};
    for (const p of platforms) {
      try {
        const caption = captions?.[p] || captions?.instagram || "";
        if (p === "instagram") results.instagram = await instagram.publish(req.user.id, mediaUrl, caption, mediaType);
        if (p === "linkedin") results.linkedin = await linkedin.publish(req.user.id, mediaUrl, caption);
        if (p === "twitter") results.twitter = await twitter.publish(req.user.id, mediaUrl, caption);
      } catch (err) { errors[p] = err.message; }
    }
    logUsage(req.user.id, "publish", Object.keys(results).join(","));
    const posted = Object.keys(results), failed = Object.keys(errors);
    if (!posted.length) return res.status(500).json({ error: "All platforms failed.", errors });
    res.json({ success: true, posted, failed, errors: failed.length ? errors : undefined });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;

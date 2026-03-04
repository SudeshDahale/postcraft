// routes/schedule.js
// CRUD for scheduled posts. Execution is handled by the cron in index.js.

const express = require("express");
const router = express.Router();
const { v4: uuidv4 } = require("uuid");
const {
  insertScheduledPost,
  getAllScheduledPosts,
  deleteScheduledPost,
} = require("../db/database");

// POST /schedule
// Body: { runAt, platforms, imageUrl, videoUrl, captions, mediaType }
router.post("/", (req, res) => {
  try {
    const { runAt, platforms, imageUrl, videoUrl, captions, mediaType = "image" } = req.body;

    if (!runAt || !platforms || !captions) {
      return res.status(400).json({ error: "runAt, platforms, and captions are required." });
    }

    if (runAt <= Date.now()) {
      return res.status(400).json({ error: "runAt must be in the future." });
    }

    const post = {
      id: uuidv4(),
      runAt,
      platforms,
      imageUrl: imageUrl || "",
      videoUrl: videoUrl || null,
      captions,
      mediaType,
    };

    insertScheduledPost(post);
    res.json({ scheduled: true, id: post.id, runAt });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /schedule — list all pending scheduled posts
router.get("/", (req, res) => {
  try {
    const posts = getAllScheduledPosts();
    res.json(posts);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /schedule/:id — cancel a scheduled post
router.delete("/:id", (req, res) => {
  try {
    deleteScheduledPost(req.params.id);
    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

// routes/schedule.js
const express = require("express");
const router = express.Router();
const { v4: uuidv4 } = require("uuid");
const { insertScheduledPost, getUserScheduledPosts, deleteScheduledPost } = require("../db/database");
const { requireAuth } = require("../middleware/auth");

router.post("/", requireAuth, (req, res) => {
  try {
    const { runAt, platforms, imageUrl, videoUrl, captions, mediaType = "image" } = req.body;
    if (!runAt || !platforms || !captions) return res.status(400).json({ error: "runAt, platforms, captions required." });
    if (runAt <= Date.now()) return res.status(400).json({ error: "runAt must be in the future." });
    const post = { id: uuidv4(), userId: req.user.id, runAt, platforms, imageUrl, videoUrl, captions, mediaType };
    insertScheduledPost(post);
    res.json({ scheduled: true, id: post.id, runAt });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get("/", requireAuth, (req, res) => {
  res.json(getUserScheduledPosts(req.user.id));
});

router.delete("/:id", requireAuth, (req, res) => {
  deleteScheduledPost(req.params.id, req.user.id);
  res.json({ deleted: true });
});

module.exports = router;

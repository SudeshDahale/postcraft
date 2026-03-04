// routes/config.js — per-user config including LLM provider selection

const express = require("express");
const router = express.Router();
const { getAllUserConfig, setUserConfig, USER_SETTABLE_KEYS } = require("../db/database");
const { requireAuth } = require("../middleware/auth");

// GET /config — return this user's config (values masked)
router.get("/", requireAuth, (req, res) => {
  const raw = getAllUserConfig(req.user.id);
  const sanitized = {};

  for (const key of USER_SETTABLE_KEYS) {
    const val = raw[key];
    if (val) {
      // Don't mask non-secret fields
      const nonSecret = ["LLM_PROVIDER", "LLM_MODEL", "INSTAGRAM_ACCOUNT_ID", "LINKEDIN_AUTHOR_URN", "INSTAGRAM_TOKEN_EXPIRES_AT"];
      sanitized[key] = {
        set: true,
        preview: nonSecret.includes(key) ? val : val.slice(0, 6) + "••••••",
        ...(nonSecret.includes(key) ? { value: val } : {}),
      };
    } else {
      sanitized[key] = { set: false, preview: "" };
    }
  }

  res.json(sanitized);
});

// POST /config — save one or more keys for this user
router.post("/", requireAuth, (req, res) => {
  const updates = req.body;
  const saved = [];

  for (const [key, value] of Object.entries(updates)) {
    if (!USER_SETTABLE_KEYS.includes(key)) continue;
    if (typeof value !== "string") continue;
    setUserConfig(req.user.id, key, value.trim());
    saved.push(key);
  }

  if (saved.length === 0) return res.status(400).json({ error: "No valid keys provided." });
  res.json({ saved });
});

module.exports = router;

// routes/config.js
// Endpoints to persist and retrieve API keys/credentials.
// Keys live in the SQLite DB — users set them once and forget.

const express = require("express");
const router = express.Router();
const { getAllConfig, setConfig } = require("../db/database");

const SETTABLE_KEYS = [
  "GROQ_API_KEY",
  "FAL_API_KEY",
  "INSTAGRAM_USER_TOKEN",
  "INSTAGRAM_ACCOUNT_ID",
  "META_APP_ID",
  "META_APP_SECRET",
  "LINKEDIN_ACCESS_TOKEN",
  "LINKEDIN_AUTHOR_URN",
  "TWITTER_BEARER_TOKEN",
];

// GET /config — return saved config (token values masked for security)
router.get("/", (req, res) => {
  const raw = getAllConfig();

  // Mask sensitive values — send presence info + first 6 chars for UX
  const sanitized = {};
  for (const key of SETTABLE_KEYS) {
    const val = raw[key];
    if (val) {
      sanitized[key] = {
        set: true,
        preview: val.slice(0, 6) + "••••••",
      };
    } else {
      sanitized[key] = { set: false, preview: "" };
    }
  }

  // Also send token expiry info
  sanitized.INSTAGRAM_TOKEN_EXPIRES_AT = raw.INSTAGRAM_TOKEN_EXPIRES_AT
    ? { set: true, value: parseInt(raw.INSTAGRAM_TOKEN_EXPIRES_AT, 10) }
    : { set: false };

  res.json(sanitized);
});

// POST /config — save one or more keys
router.post("/", (req, res) => {
  const updates = req.body; // { KEY: value, KEY2: value2, ... }
  const saved = [];

  for (const [key, value] of Object.entries(updates)) {
    if (!SETTABLE_KEYS.includes(key)) continue;
    if (typeof value !== "string") continue;
    setConfig(key, value.trim());
    saved.push(key);
  }

  if (saved.length === 0) {
    return res.status(400).json({ error: "No valid keys provided." });
  }

  res.json({ saved });
});

module.exports = router;

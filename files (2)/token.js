// routes/token.js
const express = require("express");
const router = express.Router();
const { exchangeToken, refreshToken, getTokenStatus } = require("../services/tokenManager");
const { setUserConfig } = require("../db/database");
const { requireAuth } = require("../middleware/auth");

router.get("/status", requireAuth, (req, res) => {
  res.json(getTokenStatus(req.user.id));
});

router.post("/exchange", requireAuth, async (req, res) => {
  try {
    const { shortToken, appId, appSecret } = req.body;
    if (!shortToken || !appId || !appSecret) return res.status(400).json({ error: "shortToken, appId, appSecret required." });
    setUserConfig(req.user.id, "META_APP_ID", appId.trim());
    setUserConfig(req.user.id, "META_APP_SECRET", appSecret.trim());
    const result = await exchangeToken(req.user.id, shortToken.trim());
    res.json({ success: true, ...result });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post("/refresh", requireAuth, async (req, res) => {
  try {
    const result = await refreshToken(req.user.id);
    res.json({ success: true, ...result });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;

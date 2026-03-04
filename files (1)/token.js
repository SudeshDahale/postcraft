// routes/token.js
// Instagram token lifecycle endpoints.

const express = require("express");
const router = express.Router();
const { exchangeToken, refreshLongLivedToken, getTokenStatus } = require("../services/tokenManager");
const { setConfig } = require("../db/database");

// GET /token/status
router.get("/status", (req, res) => {
  try {
    const status = getTokenStatus();
    res.json(status);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /token/exchange  { shortToken, appId, appSecret }
// Exchanges a short-lived token for a 60-day long-lived token.
// appId and appSecret are saved to DB for future auto-renewals.
router.post("/exchange", async (req, res) => {
  try {
    const { shortToken, appId, appSecret } = req.body;
    if (!shortToken || !appId || !appSecret) {
      return res.status(400).json({ error: "shortToken, appId, and appSecret are required." });
    }

    // Persist app credentials for auto-renewal
    setConfig("META_APP_ID", appId.trim());
    setConfig("META_APP_SECRET", appSecret.trim());

    const result = await exchangeToken(shortToken.trim());
    res.json({ success: true, ...result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /token/refresh — manually trigger a refresh
router.post("/refresh", async (req, res) => {
  try {
    const result = await refreshLongLivedToken();
    res.json({ success: true, ...result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

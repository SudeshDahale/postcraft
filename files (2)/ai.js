// routes/ai.js — user-scoped multi-provider LLM proxy

const express = require("express");
const router = express.Router();
const { generate, getProviderList } = require("../services/llmService");
const { logUsage } = require("../db/database");
const { requireAuth } = require("../middleware/auth");

// GET /ai/providers — return all supported LLM providers + models
router.get("/providers", (req, res) => {
  res.json(getProviderList());
});

// POST /ai/generate — generate text using user's configured LLM
router.post("/generate", requireAuth, async (req, res) => {
  try {
    const { messages } = req.body;
    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: "messages array is required." });
    }

    const content = await generate(req.user.id, messages);
    logUsage(req.user.id, "ai_generate");
    res.json({ content });
  } catch (err) {
    console.error("[AI] Error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

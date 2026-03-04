// routes/ai.js
// Proxies AI generation requests so the Groq API key never leaves the server.

const express = require("express");
const router = express.Router();
const axios = require("axios");
const { getConfig } = require("../db/database");

// POST /ai/generate
// Body: { messages: [...], mediaType: "image" | "video" }
router.post("/generate", async (req, res) => {
  try {
    const groqKey = getConfig("GROQ_API_KEY");
    if (!groqKey) {
      return res.status(400).json({ error: "Groq API key not configured. Please save it in Settings." });
    }

    const { messages, mediaType = "image" } = req.body;
    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: "messages array is required." });
    }

    const response = await axios.post(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        model: "llama-3.3-70b-versatile",
        messages,
        temperature: 0.9,
        max_tokens: 1200,
      },
      {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${groqKey}`,
        },
      }
    );

    const content = response.data.choices[0].message.content;
    res.json({ content });
  } catch (err) {
    const msg = err.response?.data?.error?.message || err.message;
    console.error("[AI] Groq error:", msg);
    res.status(500).json({ error: msg });
  }
});

module.exports = router;

// services/videoGenerator.js
// Generates short videos using fal.ai's video generation models.
// Uses kling-video for best quality short-form social content.

const axios = require("axios");
const { getConfig } = require("../db/database");

const FAL_BASE = "https://fal.run";

// ── Generate a video from a text prompt ────────────────────────────────────

async function generateVideoFromPrompt(prompt, style = "") {
  const falKey = getConfig("FAL_API_KEY");
  if (!falKey) throw new Error("fal.ai API key not configured.");

  const fullPrompt = style ? `${prompt}, ${style}` : prompt;

  // fal-ai/kling-video — 5-second video, square aspect ratio for Instagram
  const response = await axios.post(
    `${FAL_BASE}/fal-ai/kling-video/v1.6/standard/text-to-video`,
    {
      prompt: fullPrompt,
      duration: "5",          // 5 seconds — ideal for Reels
      aspect_ratio: "1:1",    // square for Instagram
    },
    {
      headers: {
        Authorization: `Key ${falKey}`,
        "Content-Type": "application/json",
      },
      timeout: 300000, // 5 min — video gen takes longer than images
    }
  );

  const videoUrl = response.data?.video?.url;
  if (!videoUrl) throw new Error("fal.ai did not return a video URL.");

  return videoUrl;
}

// ── Generate a video from an existing image (image-to-video) ───────────────

async function generateVideoFromImage(imageUrl, prompt = "Animate this image subtly and elegantly") {
  const falKey = getConfig("FAL_API_KEY");
  if (!falKey) throw new Error("fal.ai API key not configured.");

  const response = await axios.post(
    `${FAL_BASE}/fal-ai/kling-video/v1.6/standard/image-to-video`,
    {
      prompt,
      image_url: imageUrl,
      duration: "5",
      aspect_ratio: "1:1",
    },
    {
      headers: {
        Authorization: `Key ${falKey}`,
        "Content-Type": "application/json",
      },
      timeout: 300000,
    }
  );

  const videoUrl = response.data?.video?.url;
  if (!videoUrl) throw new Error("fal.ai did not return a video URL.");

  return videoUrl;
}

module.exports = { generateVideoFromPrompt, generateVideoFromImage };

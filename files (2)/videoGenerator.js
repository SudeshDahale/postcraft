// services/videoGenerator.js
const axios = require("axios");
const { getUserConfig } = require("../db/database");

async function generateVideoFromPrompt(userId, prompt, style = "") {
  const falKey = getUserConfig(userId, "FAL_API_KEY");
  if (!falKey) throw new Error("fal.ai API key not configured.");
  const fullPrompt = style ? `${prompt}, ${style}` : prompt;
  const r = await axios.post("https://fal.run/fal-ai/kling-video/v1.6/standard/text-to-video",
    { prompt: fullPrompt, duration: "5", aspect_ratio: "1:1" },
    { headers: { Authorization: `Key ${falKey}`, "Content-Type": "application/json" }, timeout: 300000 }
  );
  const url = r.data?.video?.url;
  if (!url) throw new Error("fal.ai did not return a video URL.");
  return url;
}

async function generateImage(userId, prompt) {
  const falKey = getUserConfig(userId, "FAL_API_KEY");
  if (!falKey) throw new Error("fal.ai API key not configured.");
  const r = await axios.post("https://fal.run/fal-ai/flux/schnell",
    { prompt, image_size: "square_hd", num_images: 1, num_inference_steps: 4 },
    { headers: { Authorization: `Key ${falKey}`, "Content-Type": "application/json" }, timeout: 60000 }
  );
  const url = r.data?.images?.[0]?.url;
  if (!url) throw new Error("fal.ai did not return an image URL.");
  return url;
}

module.exports = { generateVideoFromPrompt, generateImage };

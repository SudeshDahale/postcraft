// services/instagram.js
// Publishes images AND videos (Reels) to Instagram via Graph API.

const axios = require("axios");
const { getConfig } = require("../db/database");

const GRAPH = "https://graph.facebook.com/v19.0";

function getCredentials() {
  const token = getConfig("INSTAGRAM_USER_TOKEN");
  const accountId = getConfig("INSTAGRAM_ACCOUNT_ID");

  if (!token) throw new Error("Instagram access token not configured. Please save it in Settings.");
  if (!accountId) throw new Error("Instagram Account ID not configured. Please save it in Settings.");

  return { token, accountId };
}

// ── Publish an IMAGE post ───────────────────────────────────────────────────

async function publishImage(imageUrl, caption) {
  const { token, accountId } = getCredentials();

  // Step 1: Create media container
  const containerRes = await axios.post(`${GRAPH}/${accountId}/media`, {
    image_url: imageUrl,
    caption,
    access_token: token,
  });

  if (containerRes.data.error) throw new Error(containerRes.data.error.message);
  const containerId = containerRes.data.id;

  // Step 2: Publish container
  const publishRes = await axios.post(`${GRAPH}/${accountId}/media_publish`, {
    creation_id: containerId,
    access_token: token,
  });

  if (publishRes.data.error) throw new Error(publishRes.data.error.message);
  return publishRes.data.id;
}

// ── Publish a VIDEO (Reel) ──────────────────────────────────────────────────

async function publishVideo(videoUrl, caption) {
  const { token, accountId } = getCredentials();

  // Step 1: Upload video as a Reel container
  const containerRes = await axios.post(`${GRAPH}/${accountId}/media`, {
    media_type: "REELS",
    video_url: videoUrl,
    caption,
    share_to_feed: true,   // also show on feed, not just Reels tab
    access_token: token,
  });

  if (containerRes.data.error) throw new Error(containerRes.data.error.message);
  const containerId = containerRes.data.id;

  // Step 2: Poll until container is ready (video encoding takes time)
  await waitForContainer(containerId, token);

  // Step 3: Publish
  const publishRes = await axios.post(`${GRAPH}/${accountId}/media_publish`, {
    creation_id: containerId,
    access_token: token,
  });

  if (publishRes.data.error) throw new Error(publishRes.data.error.message);
  return publishRes.data.id;
}

// ── Poll container status until FINISHED ───────────────────────────────────

async function waitForContainer(containerId, token, maxWaitMs = 120000) {
  const start = Date.now();

  while (Date.now() - start < maxWaitMs) {
    const res = await axios.get(`${GRAPH}/${containerId}`, {
      params: { fields: "status_code", access_token: token },
    });

    const status = res.data.status_code;
    console.log(`[Instagram] Container ${containerId} status: ${status}`);

    if (status === "FINISHED") return;
    if (status === "ERROR") throw new Error("Instagram video container encoding failed.");

    // Wait 5 seconds between polls
    await new Promise((r) => setTimeout(r, 5000));
  }

  throw new Error("Instagram video container timed out waiting for FINISHED status.");
}

// ── Unified publish (picks image or video automatically) ───────────────────

async function publish(mediaUrl, caption, mediaType = "image") {
  if (mediaType === "video") {
    return publishVideo(mediaUrl, caption);
  }
  return publishImage(mediaUrl, caption);
}

module.exports = { publish, publishImage, publishVideo };

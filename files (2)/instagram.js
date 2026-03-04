// services/instagram.js — user-scoped

const axios = require("axios");
const { getUserConfig } = require("../db/database");

const GRAPH = "https://graph.facebook.com/v19.0";

function getCredentials(userId) {
  const token = getUserConfig(userId, "INSTAGRAM_USER_TOKEN");
  const accountId = getUserConfig(userId, "INSTAGRAM_ACCOUNT_ID");
  if (!token) throw new Error("Instagram access token not configured.");
  if (!accountId) throw new Error("Instagram Account ID not configured.");
  return { token, accountId };
}

async function publishImage(userId, imageUrl, caption) {
  const { token, accountId } = getCredentials(userId);
  const c = await axios.post(`${GRAPH}/${accountId}/media`, { image_url: imageUrl, caption, access_token: token });
  if (c.data.error) throw new Error(c.data.error.message);
  const p = await axios.post(`${GRAPH}/${accountId}/media_publish`, { creation_id: c.data.id, access_token: token });
  if (p.data.error) throw new Error(p.data.error.message);
  return p.data.id;
}

async function publishVideo(userId, videoUrl, caption) {
  const { token, accountId } = getCredentials(userId);
  const c = await axios.post(`${GRAPH}/${accountId}/media`, { media_type: "REELS", video_url: videoUrl, caption, share_to_feed: true, access_token: token });
  if (c.data.error) throw new Error(c.data.error.message);
  await waitForContainer(c.data.id, token);
  const p = await axios.post(`${GRAPH}/${accountId}/media_publish`, { creation_id: c.data.id, access_token: token });
  if (p.data.error) throw new Error(p.data.error.message);
  return p.data.id;
}

async function waitForContainer(id, token, maxMs = 120000) {
  const start = Date.now();
  while (Date.now() - start < maxMs) {
    const r = await axios.get(`${GRAPH}/${id}`, { params: { fields: "status_code", access_token: token } });
    if (r.data.status_code === "FINISHED") return;
    if (r.data.status_code === "ERROR") throw new Error("Instagram video encoding failed.");
    await new Promise((res) => setTimeout(res, 5000));
  }
  throw new Error("Instagram video container timed out.");
}

async function publish(userId, mediaUrl, caption, mediaType = "image") {
  return mediaType === "video" ? publishVideo(userId, mediaUrl, caption) : publishImage(userId, mediaUrl, caption);
}

module.exports = { publish };

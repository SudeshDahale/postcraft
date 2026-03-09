const axios = require("axios");
const fs = require("fs");
require("dotenv").config();

const DB_FILE = "./db.json";
const GRAPH_URL = "https://graph.facebook.com/v19.0";

let PAGE_ACCESS_TOKEN = null;
let TOKEN_EXPIRY = 0;
let ACCOUNT_ID = null;


/* ================================
   DATABASE FUNCTIONS
================================ */

function loadDB() {
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify({
      scheduled: [],
      instagram: { token: null, expiry: 0 }
    }));
  }
  return JSON.parse(fs.readFileSync(DB_FILE));
}

function saveDB(data) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}


/* ================================
   LOAD STORED TOKEN
   FIX: also fallback to INSTAGRAM_ACCESS_TOKEN env var
================================ */

function loadStoredToken() {
  const db = loadDB();
  if (db.instagram && db.instagram.token) {
    PAGE_ACCESS_TOKEN = db.instagram.token;
    TOKEN_EXPIRY = db.instagram.expiry;
    ACCOUNT_ID = db.instagram.accountId || process.env.INSTAGRAM_ACCOUNT_ID || null;
    console.log("✅ Loaded Instagram token from DB");
  } else if (process.env.INSTAGRAM_ACCESS_TOKEN) {
    PAGE_ACCESS_TOKEN = process.env.INSTAGRAM_ACCESS_TOKEN;
    TOKEN_EXPIRY = Date.now() + (60 * 24 * 60 * 60 * 1000);
    ACCOUNT_ID = process.env.INSTAGRAM_ACCOUNT_ID || null;
    console.log("✅ Loaded Instagram token from .env");
  } else {
    console.warn("⚠️  No Instagram token found in DB or .env");
  }
}


/* ================================
   SAVE TOKEN
================================ */

function saveToken(token, expiry, accountId = null) {
  // Always update in-memory immediately
  PAGE_ACCESS_TOKEN = token;
  TOKEN_EXPIRY      = expiry;
  if (accountId) ACCOUNT_ID = accountId;

  // Then persist to disk
  const db = loadDB();
  db.instagram = { token, expiry, accountId: ACCOUNT_ID };
  saveDB(db);

  console.log(`✅ Token saved. Account ID: ${ACCOUNT_ID || "not set"}`);
}


/* ================================
   REFRESH TOKEN
   FIX: use current PAGE_ACCESS_TOKEN as fb_exchange_token if env var not set.
   Long-lived tokens can refresh themselves — no need for the original short token.
================================ */

async function refreshLongLivedToken() {
  const appId     = process.env.META_APP_ID;
  const appSecret = process.env.META_APP_SECRET;
  const sourceToken = process.env.INSTAGRAM_USER_TOKEN || PAGE_ACCESS_TOKEN;

  if (!appId || !appSecret || !sourceToken) {
    throw new Error(
      "Cannot refresh: META_APP_ID, META_APP_SECRET, and a token are required in .env"
    );
  }

  const response = await axios.get(`${GRAPH_URL}/oauth/access_token`, {
    params: {
      grant_type: "fb_exchange_token",
      client_id: appId,
      client_secret: appSecret,
      fb_exchange_token: sourceToken
    }
  });

  const token  = response.data.access_token;
  const expiry = Date.now() + ((response.data.expires_in || 5184000) * 1000);

  PAGE_ACCESS_TOKEN = token;
  TOKEN_EXPIRY      = expiry;
  saveToken(token, expiry);

  console.log("✅ Instagram token refreshed and saved");
  return token;
}


/* ================================
   GET TOKEN
   FIX: don't attempt refresh if app credentials are missing.
   Just use the stored token as-is — it's valid until expiry.
================================ */

async function getPageAccessToken() {
  if (!PAGE_ACCESS_TOKEN) {
    throw new Error(
      "No Instagram access token. Save it via the UI or set INSTAGRAM_ACCESS_TOKEN in .env"
    );
  }

  const FIVE_DAYS = 5 * 24 * 60 * 60 * 1000;
  const nearExpiry = TOKEN_EXPIRY > 0 && Date.now() > TOKEN_EXPIRY - FIVE_DAYS;

  if (nearExpiry && process.env.META_APP_ID && process.env.META_APP_SECRET) {
    console.log("Token near expiry — refreshing...");
    return await refreshLongLivedToken();
  }

  return PAGE_ACCESS_TOKEN;
}


/* ================================
   DETECT VIDEO
   FIX: strip query params before checking extension.
   fal.ai CDN URLs have no extension — rely on mediaType hint instead.
================================ */

function isVideoUrl(url, mediaType) {
  if (mediaType === "video") return true;
  if (mediaType === "image") return false;
  const path = url.toLowerCase().split("?")[0];
  return path.endsWith(".mp4") || path.endsWith(".mov") || path.endsWith(".webm");
}


/* ================================
   POLL CONTAINER STATUS
================================ */

async function pollContainerStatus(containerId, token, maxWaitMs = 300000) {
  const interval = 5000;
  const start = Date.now();

  while (Date.now() - start < maxWaitMs) {
    await new Promise(r => setTimeout(r, interval));

    const res = await axios.get(`${GRAPH_URL}/${containerId}`, {
      params: { fields: "status_code", access_token: token }
    });

    const status = res.data.status_code;
    console.log(`Container ${containerId} status: ${status}`);

    if (status === "FINISHED") return true;
    if (status === "ERROR")    throw new Error("Instagram container processing failed");
  }

  throw new Error("Timed out waiting for Instagram video container (5 min)");
}


/* ================================
   PUBLISH POST
   FIX: accept mediaType param for reliable video detection
   FIX: log full Instagram API error for debugging
================================ */

async function publish(mediaUrl, caption, mediaType = null) {
  const token     = await getPageAccessToken();
  const accountId = ACCOUNT_ID || process.env.INSTAGRAM_ACCOUNT_ID;

  if (!accountId) throw new Error("Instagram Account ID not set — save it via the UI config panel");
  if (!mediaUrl)  throw new Error("Media URL is missing");

  const isVideo = isVideoUrl(mediaUrl, mediaType);
  console.log(`📤 Publishing as ${isVideo ? "REEL/VIDEO" : "IMAGE"}`);

  const containerPayload = isVideo
    ? { media_type: "REELS", video_url: mediaUrl, caption, share_to_feed: true, access_token: token }
    : { image_url: mediaUrl, caption, access_token: token };

  let containerRes;
  try {
    containerRes = await axios.post(`${GRAPH_URL}/${accountId}/media`, containerPayload);
  } catch (err) {
    const igError = err.response?.data?.error;
    console.error("❌ Container error:", JSON.stringify(igError || err.message, null, 2));
    throw new Error(igError?.message || err.message);
  }

  const containerId = containerRes.data.id;
  console.log("📦 Container created:", containerId);

  if (isVideo) {
    console.log("⏳ Polling until video is ready...");
    await pollContainerStatus(containerId, token);
  }

  let publishRes;
  try {
    publishRes = await axios.post(`${GRAPH_URL}/${accountId}/media_publish`, {
      creation_id: containerId,
      access_token: token
    });
  } catch (err) {
    const igError = err.response?.data?.error;
    console.error("❌ Publish error:", JSON.stringify(igError || err.message, null, 2));
    throw new Error(igError?.message || err.message);
  }

  console.log("🎉 Published:", publishRes.data.id);
  return { id: publishRes.data.id };
}


/* ================================
   EXPORTS
================================ */

exports.publish               = publish;
exports.refreshLongLivedToken = refreshLongLivedToken;
exports.loadStoredToken       = loadStoredToken;
exports.saveToken             = saveToken;
exports.getLoadedToken        = () => PAGE_ACCESS_TOKEN;
exports.getLoadedAccountId    = () => ACCOUNT_ID;
// services/tokenManager.js — user-scoped
const axios = require("axios");
const { getUserConfig, setUserConfig, logToken, getAllUsers } = require("../db/database");

const META_GRAPH = "https://graph.facebook.com/v19.0";

async function exchangeToken(userId, shortToken) {
  const appId = getUserConfig(userId, "META_APP_ID");
  const appSecret = getUserConfig(userId, "META_APP_SECRET");
  if (!appId || !appSecret) throw new Error("META_APP_ID and META_APP_SECRET must be saved first.");

  const { data } = await axios.get(`${META_GRAPH}/oauth/access_token`, {
    params: { grant_type: "fb_exchange_token", client_id: appId, client_secret: appSecret, fb_exchange_token: shortToken },
  });
  if (!data.access_token) throw new Error("Meta did not return an access token.");

  const expiresInSeconds = data.expires_in || 5184000;
  const expiresAt = Math.floor(Date.now() / 1000) + expiresInSeconds;
  setUserConfig(userId, "INSTAGRAM_USER_TOKEN", data.access_token);
  setUserConfig(userId, "INSTAGRAM_TOKEN_EXPIRES_AT", String(expiresAt));
  logToken(userId, "exchange", `Expires ${new Date(expiresAt * 1000).toISOString()}`);

  return { token: data.access_token, expiresAt, daysLeft: Math.round(expiresInSeconds / 86400) };
}

async function refreshToken(userId) {
  const token = getUserConfig(userId, "INSTAGRAM_USER_TOKEN");
  const appId = getUserConfig(userId, "META_APP_ID");
  const appSecret = getUserConfig(userId, "META_APP_SECRET");
  if (!token || !appId || !appSecret) throw new Error("Missing credentials for token refresh.");

  const { data } = await axios.get(`${META_GRAPH}/oauth/access_token`, {
    params: { grant_type: "fb_exchange_token", client_id: appId, client_secret: appSecret, fb_exchange_token: token },
  });
  if (!data.access_token) throw new Error("Meta did not return a refreshed token.");

  const expiresInSeconds = data.expires_in || 5184000;
  const expiresAt = Math.floor(Date.now() / 1000) + expiresInSeconds;
  setUserConfig(userId, "INSTAGRAM_USER_TOKEN", data.access_token);
  setUserConfig(userId, "INSTAGRAM_TOKEN_EXPIRES_AT", String(expiresAt));
  logToken(userId, "auto_refresh", `New expiry: ${new Date(expiresAt * 1000).toISOString()}`);
  return { token: data.access_token, expiresAt };
}

function getTokenStatus(userId) {
  const token = getUserConfig(userId, "INSTAGRAM_USER_TOKEN");
  const expiresAt = parseInt(getUserConfig(userId, "INSTAGRAM_TOKEN_EXPIRES_AT") || "0", 10);
  const now = Math.floor(Date.now() / 1000);
  if (!token) return { status: "missing", daysLeft: 0 };
  if (expiresAt === 0) return { status: "unknown", daysLeft: null, token };
  const daysLeft = Math.max(0, Math.round((expiresAt - now) / 86400));
  if (daysLeft <= 0) return { status: "expired", daysLeft: 0, token, expiresAt };
  if (daysLeft <= 10) return { status: "expiring_soon", daysLeft, token, expiresAt };
  return { status: "valid", daysLeft, token, expiresAt };
}

// Called by cron — checks all users
async function autoRenewAllUsers() {
  const users = getAllUsers();
  for (const user of users) {
    const status = getTokenStatus(user.id);
    if (status.daysLeft !== null && status.daysLeft <= 10 && status.status !== "missing" && status.status !== "expired") {
      try {
        await refreshToken(user.id);
        console.log(`[TokenManager] ✅ Renewed token for ${user.email}`);
      } catch (err) {
        console.error(`[TokenManager] ❌ Failed renewal for ${user.email}: ${err.message}`);
        logToken(user.id, "auto_renew_failed", err.message);
      }
    }
  }
}

module.exports = { exchangeToken, refreshToken, getTokenStatus, autoRenewAllUsers };

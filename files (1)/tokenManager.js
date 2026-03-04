// services/tokenManager.js
// Handles Instagram token lifecycle:
//   - Exchange short-lived → long-lived (60 days)
//   - Auto-renew on day 50 via cron
//   - Store expiry in DB

const axios = require("axios");
const { getConfig, setConfig, logToken } = require("../db/database");

const META_GRAPH = "https://graph.facebook.com/v19.0";

// ── Exchange a short-lived token for a 60-day long-lived token ──────────────

async function exchangeToken(shortToken) {
  const appId = getConfig("META_APP_ID");
  const appSecret = getConfig("META_APP_SECRET");

  if (!appId || !appSecret) {
    throw new Error("META_APP_ID and META_APP_SECRET must be saved in config first.");
  }

  const url = `${META_GRAPH}/oauth/access_token`;
  const { data } = await axios.get(url, {
    params: {
      grant_type: "fb_exchange_token",
      client_id: appId,
      client_secret: appSecret,
      fb_exchange_token: shortToken,
    },
  });

  if (!data.access_token) {
    throw new Error("Meta did not return an access token.");
  }

  const expiresInSeconds = data.expires_in || 5184000; // 60 days default
  const expiresAt = Math.floor(Date.now() / 1000) + expiresInSeconds;

  setConfig("INSTAGRAM_USER_TOKEN", data.access_token);
  setConfig("INSTAGRAM_TOKEN_EXPIRES_AT", String(expiresAt));

  logToken("exchange", `New token expires at ${new Date(expiresAt * 1000).toISOString()}`);

  return {
    token: data.access_token,
    expiresAt,
    daysLeft: Math.round(expiresInSeconds / 86400),
  };
}

// ── Refresh a long-lived token (Meta allows refreshing any time before expiry) ─

async function refreshLongLivedToken() {
  const currentToken = getConfig("INSTAGRAM_USER_TOKEN");
  const appId = getConfig("META_APP_ID");
  const appSecret = getConfig("META_APP_SECRET");

  if (!currentToken || !appId || !appSecret) {
    throw new Error("Missing token or app credentials for refresh.");
  }

  const url = `${META_GRAPH}/oauth/access_token`;
  const { data } = await axios.get(url, {
    params: {
      grant_type: "fb_exchange_token",
      client_id: appId,
      client_secret: appSecret,
      fb_exchange_token: currentToken,
    },
  });

  if (!data.access_token) {
    throw new Error("Meta did not return a refreshed token.");
  }

  const expiresInSeconds = data.expires_in || 5184000;
  const expiresAt = Math.floor(Date.now() / 1000) + expiresInSeconds;

  setConfig("INSTAGRAM_USER_TOKEN", data.access_token);
  setConfig("INSTAGRAM_TOKEN_EXPIRES_AT", String(expiresAt));

  logToken("auto_refresh", `Token refreshed. New expiry: ${new Date(expiresAt * 1000).toISOString()}`);
  console.log(`[TokenManager] ✅ Token auto-renewed. Expires: ${new Date(expiresAt * 1000).toISOString()}`);

  return { token: data.access_token, expiresAt };
}

// ── Check token status ──────────────────────────────────────────────────────

function getTokenStatus() {
  const token = getConfig("INSTAGRAM_USER_TOKEN");
  const expiresAt = parseInt(getConfig("INSTAGRAM_TOKEN_EXPIRES_AT") || "0", 10);
  const now = Math.floor(Date.now() / 1000);

  if (!token) return { status: "missing", daysLeft: 0, token: null };

  if (expiresAt === 0) {
    // Token exists but no expiry stored — assume it's valid
    return { status: "unknown", daysLeft: null, token, expiresAt: null };
  }

  const daysLeft = Math.max(0, Math.round((expiresAt - now) / 86400));

  if (daysLeft <= 0) return { status: "expired", daysLeft: 0, token, expiresAt };
  if (daysLeft <= 10) return { status: "expiring_soon", daysLeft, token, expiresAt };
  return { status: "valid", daysLeft, token, expiresAt };
}

// ── Auto-renew cron check (called by scheduler every day) ──────────────────

async function autoRenewIfNeeded() {
  const status = getTokenStatus();

  if (status.status === "missing" || status.status === "expired") {
    console.log(`[TokenManager] ⚠️  Token ${status.status} — cannot auto-renew without a valid token.`);
    logToken("auto_renew_skip", `Token ${status.status}`);
    return false;
  }

  // Renew if 10 or fewer days left (i.e. day 50+ of a 60-day token)
  if (status.daysLeft !== null && status.daysLeft <= 10) {
    console.log(`[TokenManager] 🔄 ${status.daysLeft} days left — triggering auto-renew...`);
    try {
      await refreshLongLivedToken();
      return true;
    } catch (err) {
      console.error("[TokenManager] ❌ Auto-renew failed:", err.message);
      logToken("auto_renew_failed", err.message);
      return false;
    }
  }

  console.log(`[TokenManager] ✅ Token healthy — ${status.daysLeft} days left. No renewal needed.`);
  return false;
}

module.exports = {
  exchangeToken,
  refreshLongLivedToken,
  autoRenewIfNeeded,
  getTokenStatus,
};

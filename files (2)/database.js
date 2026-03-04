// db/database.js — PostCraft SaaS v3
// Tables: users, user_config, global_config, scheduled_posts, token_log, usage_log

const Database = require("better-sqlite3");
const path = require("path");

const DB_PATH = path.join(__dirname, "../postcraft.db");
let db;

function getDB() {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma("journal_mode = WAL");
    initSchema();
  }
  return db;
}

function initSchema() {
  db.exec(`
    -- ── Users ──────────────────────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS users (
      id          TEXT PRIMARY KEY,
      email       TEXT UNIQUE NOT NULL,
      name        TEXT NOT NULL,
      password    TEXT NOT NULL,
      role        TEXT NOT NULL DEFAULT 'user',   -- 'user' | 'admin'
      status      TEXT NOT NULL DEFAULT 'active', -- 'active' | 'suspended' | 'pending'
      plan        TEXT NOT NULL DEFAULT 'free',   -- 'free' | 'pro' | 'enterprise'
      created_at  INTEGER NOT NULL DEFAULT (strftime('%s','now')),
      last_login  INTEGER
    );

    -- ── Per-user config (API keys, LLM choice, social tokens) ──────────────
    CREATE TABLE IF NOT EXISTS user_config (
      user_id  TEXT NOT NULL,
      key      TEXT NOT NULL,
      value    TEXT NOT NULL,
      PRIMARY KEY (user_id, key),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    -- ── Global config (admin-level: platform defaults, system settings) ────
    CREATE TABLE IF NOT EXISTS global_config (
      key   TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    -- ── Scheduled posts (per user) ─────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS scheduled_posts (
      id         TEXT PRIMARY KEY,
      user_id    TEXT NOT NULL,
      run_at     INTEGER NOT NULL,
      platforms  TEXT NOT NULL,
      image_url  TEXT,
      video_url  TEXT,
      captions   TEXT NOT NULL,
      media_type TEXT NOT NULL DEFAULT 'image',
      status     TEXT NOT NULL DEFAULT 'pending',
      created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    -- ── Token log (per user) ───────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS token_log (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id    TEXT NOT NULL,
      event      TEXT NOT NULL,
      detail     TEXT,
      created_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
    );

    -- ── Usage log ─────────────────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS usage_log (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id    TEXT NOT NULL,
      action     TEXT NOT NULL,  -- 'generate_image' | 'generate_video' | 'publish' | 'ai_generate'
      detail     TEXT,
      created_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
    );
  `);
}

// ═══════════════════════════════════════════════════════════════════════════
// USER HELPERS
// ═══════════════════════════════════════════════════════════════════════════

function createUser({ id, email, name, password, role = "user", status = "active", plan = "free" }) {
  return getDB()
    .prepare("INSERT INTO users (id, email, name, password, role, status, plan) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .run(id, email, name, password, role, status, plan);
}

function getUserByEmail(email) {
  return getDB().prepare("SELECT * FROM users WHERE email = ?").get(email);
}

function getUserById(id) {
  return getDB().prepare("SELECT * FROM users WHERE id = ?").get(id);
}

function getAllUsers() {
  return getDB().prepare("SELECT id, email, name, role, status, plan, created_at, last_login FROM users ORDER BY created_at DESC").all();
}

function updateUser(id, fields) {
  const allowed = ["name", "status", "plan", "role", "last_login"];
  const entries = Object.entries(fields).filter(([k]) => allowed.includes(k));
  if (!entries.length) return;
  const set = entries.map(([k]) => `${k} = ?`).join(", ");
  const vals = entries.map(([, v]) => v);
  return getDB().prepare(`UPDATE users SET ${set} WHERE id = ?`).run(...vals, id);
}

function deleteUser(id) {
  return getDB().prepare("DELETE FROM users WHERE id = ?").run(id);
}

function getUserCount() {
  return getDB().prepare("SELECT COUNT(*) as count FROM users").get().count;
}

function getActiveUserCount() {
  return getDB().prepare("SELECT COUNT(*) as count FROM users WHERE status = 'active'").get().count;
}

// ═══════════════════════════════════════════════════════════════════════════
// USER CONFIG HELPERS (per-user API keys, LLM, social tokens)
// ═══════════════════════════════════════════════════════════════════════════

const USER_SETTABLE_KEYS = [
  // LLM
  "LLM_PROVIDER",       // 'groq' | 'openai' | 'anthropic' | 'mistral' | 'openrouter'
  "LLM_MODEL",          // model string, e.g. 'llama-3.3-70b-versatile'
  "GROQ_API_KEY",
  "OPENAI_API_KEY",
  "ANTHROPIC_API_KEY",
  "MISTRAL_API_KEY",
  "OPENROUTER_API_KEY",
  // Image/video gen
  "FAL_API_KEY",
  // Instagram
  "INSTAGRAM_USER_TOKEN",
  "INSTAGRAM_ACCOUNT_ID",
  "INSTAGRAM_TOKEN_EXPIRES_AT",
  "META_APP_ID",
  "META_APP_SECRET",
  // LinkedIn
  "LINKEDIN_ACCESS_TOKEN",
  "LINKEDIN_AUTHOR_URN",
  // Twitter
  "TWITTER_BEARER_TOKEN",
];

function getUserConfig(userId, key) {
  const row = getDB().prepare("SELECT value FROM user_config WHERE user_id = ? AND key = ?").get(userId, key);
  return row ? row.value : null;
}

function setUserConfig(userId, key, value) {
  getDB()
    .prepare("INSERT INTO user_config (user_id, key, value) VALUES (?, ?, ?) ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value")
    .run(userId, key, value);
}

function getAllUserConfig(userId) {
  const rows = getDB().prepare("SELECT key, value FROM user_config WHERE user_id = ?").all(userId);
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

// ═══════════════════════════════════════════════════════════════════════════
// GLOBAL CONFIG
// ═══════════════════════════════════════════════════════════════════════════

function getGlobalConfig(key) {
  const row = getDB().prepare("SELECT value FROM global_config WHERE key = ?").get(key);
  return row ? row.value : null;
}

function setGlobalConfig(key, value) {
  getDB()
    .prepare("INSERT INTO global_config (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
    .run(key, value);
}

// ═══════════════════════════════════════════════════════════════════════════
// SCHEDULED POSTS
// ═══════════════════════════════════════════════════════════════════════════

function insertScheduledPost(post) {
  getDB()
    .prepare(`INSERT INTO scheduled_posts (id, user_id, run_at, platforms, image_url, video_url, captions, media_type, status)
              VALUES (@id, @user_id, @run_at, @platforms, @image_url, @video_url, @captions, @media_type, @status)`)
    .run({
      id: post.id,
      user_id: post.userId,
      run_at: post.runAt,
      platforms: JSON.stringify(post.platforms),
      image_url: post.imageUrl || "",
      video_url: post.videoUrl || null,
      captions: JSON.stringify(post.captions),
      media_type: post.mediaType || "image",
      status: "pending",
    });
}

function getPendingPosts() {
  return getDB().prepare("SELECT * FROM scheduled_posts WHERE status = 'pending'").all().map(deserializePost);
}

function getUserScheduledPosts(userId) {
  return getDB().prepare("SELECT * FROM scheduled_posts WHERE user_id = ? AND status = 'pending' ORDER BY run_at ASC").all(userId).map(deserializePost);
}

function markPostDone(id) {
  getDB().prepare("UPDATE scheduled_posts SET status = 'done' WHERE id = ?").run(id);
}

function markPostFailed(id) {
  getDB().prepare("UPDATE scheduled_posts SET status = 'failed' WHERE id = ?").run(id);
}

function deleteScheduledPost(id, userId) {
  const q = userId
    ? getDB().prepare("DELETE FROM scheduled_posts WHERE id = ? AND user_id = ?")
    : getDB().prepare("DELETE FROM scheduled_posts WHERE id = ?");
  return userId ? q.run(id, userId) : q.run(id);
}

function deserializePost(row) {
  return {
    ...row,
    platforms: JSON.parse(row.platforms),
    captions: JSON.parse(row.captions),
    runAt: row.run_at,
    imageUrl: row.image_url,
    videoUrl: row.video_url,
    mediaType: row.media_type,
    userId: row.user_id,
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// LOGS
// ═══════════════════════════════════════════════════════════════════════════

function logToken(userId, event, detail = "") {
  getDB().prepare("INSERT INTO token_log (user_id, event, detail) VALUES (?, ?, ?)").run(userId, event, detail);
}

function logUsage(userId, action, detail = "") {
  getDB().prepare("INSERT INTO usage_log (user_id, action, detail) VALUES (?, ?, ?)").run(userId, action, detail);
}

function getUserUsageStats(userId) {
  return getDB().prepare(`
    SELECT action, COUNT(*) as count
    FROM usage_log WHERE user_id = ?
    GROUP BY action
  `).all(userId);
}

function getAllUsageStats() {
  return getDB().prepare(`
    SELECT u.email, u.name, ul.action, COUNT(*) as count
    FROM usage_log ul
    JOIN users u ON u.id = ul.user_id
    GROUP BY ul.user_id, ul.action
    ORDER BY count DESC
  `).all();
}

function getRecentActivity(limit = 50) {
  return getDB().prepare(`
    SELECT ul.*, u.email, u.name
    FROM usage_log ul
    JOIN users u ON u.id = ul.user_id
    ORDER BY ul.created_at DESC
    LIMIT ?
  `).all(limit);
}

module.exports = {
  // users
  createUser, getUserByEmail, getUserById, getAllUsers, updateUser, deleteUser,
  getUserCount, getActiveUserCount,
  // user config
  getUserConfig, setUserConfig, getAllUserConfig, USER_SETTABLE_KEYS,
  // global config
  getGlobalConfig, setGlobalConfig,
  // scheduled posts
  insertScheduledPost, getPendingPosts, getUserScheduledPosts,
  markPostDone, markPostFailed, deleteScheduledPost,
  // logs
  logToken, logUsage, getUserUsageStats, getAllUsageStats, getRecentActivity,
};

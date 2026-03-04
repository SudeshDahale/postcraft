// db/database.js
// Single source of truth for all persistent data.
// Tables: config (API keys), scheduled_posts, token_log

const Database = require("better-sqlite3");
const path = require("path");

const DB_PATH = path.join(__dirname, "../postcraft.db");

let db;

function getDB() {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma("journal_mode = WAL"); // better concurrent perf
    initSchema();
  }
  return db;
}

function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS config (
      key   TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS scheduled_posts (
      id         TEXT PRIMARY KEY,
      run_at     INTEGER NOT NULL,
      platforms  TEXT NOT NULL,   -- JSON array
      image_url  TEXT NOT NULL,
      video_url  TEXT,
      captions   TEXT NOT NULL,   -- JSON object {instagram, linkedin, twitter}
      media_type TEXT NOT NULL DEFAULT 'image',  -- 'image' | 'video'
      status     TEXT NOT NULL DEFAULT 'pending' -- 'pending' | 'done' | 'failed'
    );

    CREATE TABLE IF NOT EXISTS token_log (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      event      TEXT NOT NULL,
      detail     TEXT,
      created_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
    );
  `);
}

// ── Config helpers ──────────────────────────────────────────────────────────

function getConfig(key) {
  const row = getDB().prepare("SELECT value FROM config WHERE key = ?").get(key);
  return row ? row.value : null;
}

function setConfig(key, value) {
  getDB()
    .prepare("INSERT INTO config (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
    .run(key, value);
}

function getAllConfig() {
  const rows = getDB().prepare("SELECT key, value FROM config").all();
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

// ── Scheduled posts helpers ─────────────────────────────────────────────────

function insertScheduledPost(post) {
  getDB()
    .prepare(`
      INSERT INTO scheduled_posts (id, run_at, platforms, image_url, video_url, captions, media_type, status)
      VALUES (@id, @run_at, @platforms, @image_url, @video_url, @captions, @media_type, @status)
    `)
    .run({
      id: post.id,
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
  return getDB()
    .prepare("SELECT * FROM scheduled_posts WHERE status = 'pending'")
    .all()
    .map(deserializePost);
}

function markPostDone(id) {
  getDB().prepare("UPDATE scheduled_posts SET status = 'done' WHERE id = ?").run(id);
}

function markPostFailed(id) {
  getDB().prepare("UPDATE scheduled_posts SET status = 'failed' WHERE id = ?").run(id);
}

function deleteScheduledPost(id) {
  getDB().prepare("DELETE FROM scheduled_posts WHERE id = ?").run(id);
}

function getAllScheduledPosts() {
  return getDB()
    .prepare("SELECT * FROM scheduled_posts WHERE status = 'pending' ORDER BY run_at ASC")
    .all()
    .map(deserializePost);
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
  };
}

// ── Token log helpers ───────────────────────────────────────────────────────

function logToken(event, detail = "") {
  getDB()
    .prepare("INSERT INTO token_log (event, detail) VALUES (?, ?)")
    .run(event, detail);
}

module.exports = {
  getConfig,
  setConfig,
  getAllConfig,
  insertScheduledPost,
  getPendingPosts,
  markPostDone,
  markPostFailed,
  deleteScheduledPost,
  getAllScheduledPosts,
  logToken,
};

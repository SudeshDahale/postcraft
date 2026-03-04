// index.js — PostCraft AI Server v2
// Features:
//   ✅ Persistent config (SQLite) — set API keys once, never again
//   ✅ Auto token renewal — checks daily, renews when ≤10 days left
//   ✅ Scheduled posts — survive server restarts via DB
//   ✅ Video generation support
//   ✅ Multi-platform: Instagram, LinkedIn, Twitter

require("dotenv").config();

const express = require("express");
const cors = require("cors");
const cron = require("node-cron");

const instagram = require("./services/instagram");
const linkedin = require("./services/linkedin");
const twitter = require("./services/twitter");
const { autoRenewIfNeeded } = require("./services/tokenManager");
const { getPendingPosts, markPostDone, markPostFailed } = require("./db/database");
const { errorHandler, notFound } = require("./middleware/errorHandler");

// ── Routes ───────────────────────────────────────────────────────────────────
const configRoutes = require("./routes/config");
const tokenRoutes = require("./routes/token");
const publishRoutes = require("./routes/publish");
const scheduleRoutes = require("./routes/schedule");
const videoRoutes = require("./routes/video");
const aiRoutes = require("./routes/ai");
const mediaRoutes = require("./routes/media");

const app = express();

app.use(cors());
app.use(express.json({ limit: "10mb" }));

// ── API Routes ───────────────────────────────────────────────────────────────
app.use("/config", configRoutes);
app.use("/token", tokenRoutes);
app.use("/publish", publishRoutes);
app.use("/schedule", scheduleRoutes);
app.use("/video", videoRoutes);
app.use("/ai", aiRoutes);
app.use("/media", mediaRoutes);

// Health check
app.get("/health", (req, res) => res.json({ status: "ok", timestamp: new Date().toISOString() }));

// 404 + error handler
app.use(notFound);
app.use(errorHandler);

// ── Cron: Process scheduled posts (every minute) ─────────────────────────────
cron.schedule("* * * * *", async () => {
  const now = Date.now();
  const pending = getPendingPosts();
  const due = pending.filter((p) => now >= p.runAt);

  for (const post of due) {
    console.log(`[Scheduler] Processing post ${post.id} for platforms: ${post.platforms.join(", ")}`);

    const mediaUrl = post.mediaType === "video" ? post.videoUrl : post.imageUrl;

    try {
      for (const platform of post.platforms) {
        const caption = post.captions?.[platform] || post.captions?.instagram || "";

        if (platform === "instagram") await instagram.publish(mediaUrl, caption, post.mediaType);
        if (platform === "linkedin") await linkedin.publish(mediaUrl, caption);
        if (platform === "twitter") await twitter.publish(mediaUrl, caption);
      }

      markPostDone(post.id);
      console.log(`[Scheduler] ✅ Post ${post.id} published successfully.`);
    } catch (err) {
      markPostFailed(post.id);
      console.error(`[Scheduler] ❌ Post ${post.id} failed:`, err.message);
    }
  }
});

// ── Cron: Token auto-renewal check (every day at 9 AM) ──────────────────────
// Renews the Instagram token when ≤10 days remain (i.e. day 50+ of a 60-day token).
cron.schedule("0 9 * * *", async () => {
  console.log("[TokenManager] Daily renewal check...");
  await autoRenewIfNeeded();
});

// Also run once at startup to catch missed renewals
autoRenewIfNeeded().catch((err) =>
  console.warn("[TokenManager] Startup renewal check failed:", err.message)
);

// ── Start ─────────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`\n🚀 PostCraft AI Server running on http://localhost:${PORT}`);
  console.log(`📦 Database: postcraft.db`);
  console.log(`🔑 Config: GET /config to see saved keys`);
  console.log(`⏰ Token auto-renewal: daily at 9 AM (renews when ≤10 days left)\n`);
});

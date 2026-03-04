// index.js — PostCraft AI SaaS Server v3
require("dotenv").config();
const express = require("express");
const cors = require("cors");
const cron = require("node-cron");

const { getPendingPosts, markPostDone, markPostFailed } = require("./db/database");
const instagram = require("./services/instagram");
const linkedin = require("./services/linkedin");
const twitter = require("./services/twitter");
const { autoRenewAllUsers } = require("./services/tokenManager");
const { errorHandler, notFound } = require("./middleware/errorHandler");

const app = express();
app.use(cors());
app.use(express.json({ limit: "10mb" }));

// ── Routes ────────────────────────────────────────────────────────────────────
app.use("/auth",     require("./routes/auth"));
app.use("/config",   require("./routes/config"));
app.use("/ai",       require("./routes/ai"));
app.use("/media",    require("./routes/media"));
app.use("/video",    require("./routes/video"));
app.use("/publish",  require("./routes/publish"));
app.use("/schedule", require("./routes/schedule"));
app.use("/token",    require("./routes/token"));
app.use("/admin",    require("./routes/admin"));

app.get("/health", (req, res) => res.json({ status: "ok", timestamp: new Date().toISOString() }));
app.use(notFound);
app.use(errorHandler);

// ── Cron: Execute scheduled posts (every minute) ──────────────────────────────
cron.schedule("* * * * *", async () => {
  const now = Date.now();
  const due = getPendingPosts().filter((p) => now >= p.runAt);
  for (const post of due) {
    const mediaUrl = post.mediaType === "video" ? post.videoUrl : post.imageUrl;
    try {
      for (const platform of post.platforms) {
        const caption = post.captions?.[platform] || post.captions?.instagram || "";
        if (platform === "instagram") await instagram.publish(post.userId, mediaUrl, caption, post.mediaType);
        if (platform === "linkedin") await linkedin.publish(post.userId, mediaUrl, caption);
        if (platform === "twitter") await twitter.publish(post.userId, mediaUrl, caption);
      }
      markPostDone(post.id);
      console.log(`[Scheduler] ✅ Post ${post.id} done.`);
    } catch (err) {
      markPostFailed(post.id);
      console.error(`[Scheduler] ❌ Post ${post.id} failed: ${err.message}`);
    }
  }
});

// ── Cron: Auto-renew Instagram tokens daily at 9 AM ──────────────────────────
cron.schedule("0 9 * * *", async () => {
  console.log("[TokenManager] Daily renewal check for all users...");
  await autoRenewAllUsers();
});

autoRenewAllUsers().catch(() => {});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`\n🚀 PostCraft AI SaaS Server — http://localhost:${PORT}`);
  console.log(`👤 First user to register becomes admin automatically\n`);
});

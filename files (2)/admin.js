// routes/admin.js — admin-only endpoints for user management

const express = require("express");
const router = express.Router();
const bcrypt = require("bcryptjs");
const { v4: uuidv4 } = require("uuid");
const {
  getAllUsers, getUserById, updateUser, deleteUser,
  createUser, getUserByEmail,
  getAllUsageStats, getRecentActivity,
  getUserCount, getActiveUserCount,
} = require("../db/database");
const { requireAdmin } = require("../middleware/auth");

// All admin routes require admin role
router.use(requireAdmin);

// ── GET /admin/stats ──────────────────────────────────────────────────────────
router.get("/stats", (req, res) => {
  const total = getUserCount();
  const active = getActiveUserCount();
  const usage = getAllUsageStats();
  const activity = getRecentActivity(20);
  res.json({ totalUsers: total, activeUsers: active, usage, recentActivity: activity });
});

// ── GET /admin/users ──────────────────────────────────────────────────────────
router.get("/users", (req, res) => {
  const users = getAllUsers();
  res.json(users);
});

// ── GET /admin/users/:id ──────────────────────────────────────────────────────
router.get("/users/:id", (req, res) => {
  const user = getUserById(req.params.id);
  if (!user) return res.status(404).json({ error: "User not found." });
  const { password, ...safe } = user;
  res.json(safe);
});

// ── POST /admin/users — create user directly ─────────────────────────────────
router.post("/users", async (req, res) => {
  try {
    const { email, name, password, role = "user", plan = "free", status = "active" } = req.body;
    if (!email || !name || !password) return res.status(400).json({ error: "email, name, password required." });

    const existing = getUserByEmail(email);
    if (existing) return res.status(409).json({ error: "Email already exists." });

    const hashed = await bcrypt.hash(password, 12);
    const id = uuidv4();
    createUser({ id, email: email.toLowerCase().trim(), name, password: hashed, role, status, plan });
    res.status(201).json({ id, email, name, role, plan, status });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── PATCH /admin/users/:id — update status, plan, role ───────────────────────
router.patch("/users/:id", (req, res) => {
  try {
    const { status, plan, role, name } = req.body;
    const updates = {};
    if (status !== undefined) updates.status = status;
    if (plan !== undefined) updates.plan = plan;
    if (role !== undefined) updates.role = role;
    if (name !== undefined) updates.name = name;

    // Prevent demoting self from admin
    if (req.params.id === req.user.id && role === "user") {
      return res.status(400).json({ error: "Cannot remove your own admin role." });
    }

    updateUser(req.params.id, updates);
    const updated = getUserById(req.params.id);
    const { password, ...safe } = updated;
    res.json(safe);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── DELETE /admin/users/:id ───────────────────────────────────────────────────
router.delete("/users/:id", (req, res) => {
  if (req.params.id === req.user.id) {
    return res.status(400).json({ error: "Cannot delete your own account." });
  }
  deleteUser(req.params.id);
  res.json({ deleted: true });
});

// ── POST /admin/users/:id/suspend ────────────────────────────────────────────
router.post("/users/:id/suspend", (req, res) => {
  if (req.params.id === req.user.id) return res.status(400).json({ error: "Cannot suspend yourself." });
  updateUser(req.params.id, { status: "suspended" });
  res.json({ status: "suspended" });
});

// ── POST /admin/users/:id/activate ───────────────────────────────────────────
router.post("/users/:id/activate", (req, res) => {
  updateUser(req.params.id, { status: "active" });
  res.json({ status: "active" });
});

// ── POST /admin/users/:id/plan ────────────────────────────────────────────────
router.post("/users/:id/plan", (req, res) => {
  const { plan } = req.body;
  if (!["free", "pro", "enterprise"].includes(plan)) {
    return res.status(400).json({ error: "Plan must be free, pro, or enterprise." });
  }
  updateUser(req.params.id, { plan });
  res.json({ plan });
});

module.exports = router;

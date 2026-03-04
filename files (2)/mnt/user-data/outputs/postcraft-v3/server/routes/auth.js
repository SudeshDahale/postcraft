// routes/auth.js

const express = require("express");
const router = express.Router();
const bcrypt = require("bcryptjs");
const { v4: uuidv4 } = require("uuid");
const { createUser, getUserByEmail, updateUser } = require("../db/database");
const { signToken, requireAuth } = require("../middleware/auth");

// POST /auth/register
router.post("/register", async (req, res) => {
  try {
    const { email, name, password } = req.body;
    if (!email || !name || !password) return res.status(400).json({ error: "email, name, and password are required." });
    if (password.length < 6) return res.status(400).json({ error: "Password must be at least 6 characters." });

    const existing = getUserByEmail(email);
    if (existing) return res.status(409).json({ error: "An account with this email already exists." });

    const hashed = await bcrypt.hash(password, 12);
    const id = uuidv4();

    // First user becomes admin automatically
    const { getUserCount } = require("../db/database");
    const isFirstUser = getUserCount() === 0;

    createUser({ id, email: email.toLowerCase().trim(), name, password: hashed, role: isFirstUser ? "admin" : "user", status: isFirstUser ? "active" : "active" });

    const token = signToken(id);
    res.status(201).json({ token, user: { id, email, name, role: isFirstUser ? "admin" : "user" } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /auth/login
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: "Email and password are required." });

    const user = getUserByEmail(email.toLowerCase().trim());
    if (!user) return res.status(401).json({ error: "Invalid email or password." });

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) return res.status(401).json({ error: "Invalid email or password." });

    if (user.status === "suspended") return res.status(403).json({ error: "Your account has been suspended." });

    updateUser(user.id, { last_login: Math.floor(Date.now() / 1000) });

    const token = signToken(user.id);
    res.json({ token, user: { id: user.id, email: user.email, name: user.name, role: user.role, plan: user.plan } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /auth/me — get current user info
router.get("/me", requireAuth, (req, res) => {
  const { id, email, name, role, status, plan } = req.user;
  res.json({ id, email, name, role, status, plan });
});

module.exports = router;

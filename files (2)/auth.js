// middleware/auth.js
// Verifies JWT from Authorization header, loads user, checks status.

const jwt = require("jsonwebtoken");
const { getUserById } = require("../db/database");

const JWT_SECRET = process.env.JWT_SECRET || "postcraft-secret-change-in-production";

function requireAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return res.status(401).json({ error: "No token provided. Please log in." });
  }

  const token = header.slice(7);
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = getUserById(decoded.userId);

    if (!user) return res.status(401).json({ error: "User not found." });
    if (user.status === "suspended") return res.status(403).json({ error: "Your account has been suspended. Contact support." });
    if (user.status === "pending") return res.status(403).json({ error: "Your account is pending approval." });

    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ error: "Invalid or expired token. Please log in again." });
  }
}

function requireAdmin(req, res, next) {
  requireAuth(req, res, () => {
    if (req.user.role !== "admin") {
      return res.status(403).json({ error: "Admin access required." });
    }
    next();
  });
}

function signToken(userId) {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: "30d" });
}

module.exports = { requireAuth, requireAdmin, signToken };

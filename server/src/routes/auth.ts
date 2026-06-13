import bcrypt from "bcryptjs";
import { Router } from "express";
import { db, type UserRow } from "../db/index.js";
import { AUTH_COOKIE, requireUser, signToken } from "../middleware/auth.js";

export const authRouter = Router();

const COOKIE_OPTS = {
  httpOnly: true,
  sameSite: "lax" as const,
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

authRouter.post("/signup", (req, res) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== "string" || !email.includes("@") || typeof password !== "string" || password.length < 6) {
    res.status(400).json({ error: "Valid email and a password of at least 6 characters are required." });
    return;
  }
  const existing = db.prepare(`SELECT id FROM users WHERE email = ?`).get(email.toLowerCase());
  if (existing) {
    res.status(409).json({ error: "An account with this email already exists." });
    return;
  }
  const hash = bcrypt.hashSync(password, 10);
  const result = db
    .prepare(`INSERT INTO users (email, password_hash) VALUES (?, ?)`)
    .run(email.toLowerCase(), hash);
  const userId = Number(result.lastInsertRowid);
  res.cookie(AUTH_COOKIE, signToken(userId), COOKIE_OPTS);
  res.status(201).json({ id: userId, email: email.toLowerCase() });
});

authRouter.post("/login", (req, res) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== "string" || typeof password !== "string") {
    res.status(400).json({ error: "Email and password are required." });
    return;
  }
  const user = db
    .prepare(`SELECT * FROM users WHERE email = ?`)
    .get(email.toLowerCase()) as UserRow | undefined;
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    res.status(401).json({ error: "Invalid email or password." });
    return;
  }
  res.cookie(AUTH_COOKIE, signToken(user.id), COOKIE_OPTS);
  res.json({ id: user.id, email: user.email });
});

authRouter.post("/logout", (_req, res) => {
  res.clearCookie(AUTH_COOKIE);
  res.json({ ok: true });
});

authRouter.get("/me", requireUser, (req, res) => {
  const user = db
    .prepare(`SELECT id, email FROM users WHERE id = ?`)
    .get(req.userId) as Pick<UserRow, "id" | "email"> | undefined;
  if (!user) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }
  res.json(user);
});

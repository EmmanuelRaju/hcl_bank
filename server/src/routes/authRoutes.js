import { randomBytes, randomInt, randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { HttpError } from "../errors.js";
import {
  hashSessionToken,
  SESSION_IDLE_TIMEOUT_MS,
  SESSION_COOKIE_NAME,
} from "../middleware/requireSession.js";

const PHONE_PATTERN = /^\+[1-9]\d{7,14}$/;
const ACCOUNT_TYPES = ["Everyday Current Account", "Easy Access Savings"];

const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(8).max(30),
  email: z.string().trim().email().max(254),
  accountType: z.enum(ACCOUNT_TYPES),
  password: z
    .string()
    .min(12)
    .max(72)
    .refine(
      (password) => Buffer.byteLength(password, "utf8") <= 72,
      "Password must not exceed 72 UTF-8 bytes.",
    ),
  consent: z.literal(true),
});

const loginSchema = z.object({
  customerId: z.string().trim().min(1).max(64),
  password: z.string().min(1).max(72),
});

function parseBody(schema, body) {
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw new HttpError(
      400,
      parsed.error.issues[0]?.message ?? "Invalid request.",
    );
  }
  return parsed.data;
}

function normalizePhone(phone) {
  let normalized = phone.replace(/[\s()-]/g, "");
  if (normalized.startsWith("00")) normalized = `+${normalized.slice(2)}`;
  if (!PHONE_PATTERN.test(normalized)) {
    throw new HttpError(
      400,
      "Enter a valid phone number in international format, such as +447700900412.",
    );
  }
  return normalized;
}

function setSessionCookie(res, token, expiresAt, secure) {
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure,
    sameSite: "strict",
    path: "/api",
    expires: new Date(expiresAt),
  });
}

function publicSession(user, expiresAt, idleTimeoutMs) {
  return {
    customerId: user.customer_id,
    displayName: user.display_name,
    email: user.email,
    phone: user.phone_e164,
    expiresAt,
    idleTimeoutMs,
  };
}

function newCustomerId(db) {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const candidate = `MB-${randomInt(100000, 1000000)}`;
    const existing = db
      .prepare("SELECT 1 FROM users WHERE customer_id = ?")
      .get(candidate);
    if (!existing) return candidate;
  }
  throw new HttpError(503, "A Customer ID could not be generated. Try again.");
}

function isUniqueConstraint(error) {
  return error?.code === "SQLITE_CONSTRAINT_UNIQUE";
}

export function createAuthRouter({
  db,
  requireAuth,
  sessionDurationMs = SESSION_IDLE_TIMEOUT_MS,
  secureCookies = false,
}) {
  const router = Router();
  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many sign-in attempts. Try again later." },
  });
  const registrationLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 5,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
      error: "Too many account registration attempts. Try again later.",
    },
  });

  router.post("/auth/register", registrationLimiter, async (req, res) => {
    const input = parseBody(registerSchema, req.body);
    const phone = normalizePhone(input.phone);
    const email = input.email.toLowerCase();
    const duplicate = db
      .prepare(
        `
      SELECT customer_id FROM users WHERE email = ? COLLATE NOCASE OR phone_e164 = ?
    `,
      )
      .get(email, phone);
    if (duplicate) {
      throw new HttpError(
        409,
        "An account already exists for that email address or phone number.",
      );
    }

    const customerId = newCustomerId(db);
    const passwordHash = await bcrypt.hash(input.password, 12);
    const userId = randomUUID();
    const accountNumber = `40${randomInt(10_000_000_000, 99_999_999_999)}`;
    const now = new Date().toISOString();
    const createAccount = db.transaction(() => {
      db.prepare(
        `
        INSERT INTO users (id, customer_id, display_name, phone_e164, email, password_hash, account_type, consented_at, consent_version, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      ).run(
        userId,
        customerId,
        input.name,
        phone,
        email,
        passwordHash,
        input.accountType,
        now,
        "v1",
        now,
      );
      db.prepare(
        `
        INSERT INTO accounts (user_id, account_number, account_type, balance_paise)
        VALUES (?, ?, ?, 0)
      `,
      ).run(userId, accountNumber, input.accountType);
    });

    try {
      createAccount();
    } catch (error) {
      if (isUniqueConstraint(error)) {
        throw new HttpError(
          409,
          "An account already exists for that email address or phone number.",
        );
      }
      throw error;
    }

    res.status(201).json({ customerId });
  });

  router.post("/auth/login", loginLimiter, async (req, res) => {
    const input = parseBody(loginSchema, req.body);
    const user = db
      .prepare(
        `
      SELECT id, customer_id, display_name, email, phone_e164, password_hash
      FROM users
      WHERE customer_id = ? COLLATE NOCASE
    `,
      )
      .get(input.customerId);

    if (!user || !(await bcrypt.compare(input.password, user.password_hash))) {
      throw new HttpError(401, "Customer ID or password is incorrect.");
    }

    const token = randomBytes(32).toString("base64url");
    const tokenHash = hashSessionToken(token);
    const expiresAt = Date.now() + sessionDurationMs;
    db.prepare(
      `
      INSERT INTO sessions (token_hash, user_id, created_at, expires_at)
      VALUES (?, ?, ?, ?)
    `,
    ).run(tokenHash, user.id, new Date().toISOString(), expiresAt);
    setSessionCookie(res, token, expiresAt, secureCookies);
    res.json({ session: publicSession(user, expiresAt, sessionDurationMs) });
  });

  router.get("/auth/session", requireAuth, (req, res) => {
    res.json({
      session: {
        customerId: req.auth.customerId,
        displayName: req.auth.displayName,
        email: req.auth.email,
        phone: req.auth.phone,
        expiresAt: req.auth.expiresAt,
        idleTimeoutMs: req.auth.idleTimeoutMs,
      },
    });
  });

  router.post("/auth/heartbeat", requireAuth, (req, res) => {
    res.json({
      expiresAt: req.auth.expiresAt,
      idleTimeoutMs: req.auth.idleTimeoutMs,
    });
  });

  router.delete("/auth/logout", (req, res) => {
    const token = req.cookies?.[SESSION_COOKIE_NAME];
    if (token) {
      db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(
        hashSessionToken(token),
      );
    }
    res.clearCookie(SESSION_COOKIE_NAME, {
      httpOnly: true,
      secure: secureCookies,
      sameSite: "strict",
      path: "/api",
    });
    res.status(204).end();
  });

  return router;
}

import cookieParser from "cookie-parser";
import express from "express";
import type { CookieOptions, NextFunction, Request, Response } from "express";
import { CSRF_HEADER, SESSION_COOKIE } from "./config.js";
import type { AppConfig } from "./config.js";
import { createPasswordCipher } from "./passwordCipher.js";
import { createLoginRateLimiter } from "./rateLimit.js";
import { issueToken, verifyToken } from "./tokens.js";
import type { SessionClaims } from "./tokens.js";
import { verifyCredentials } from "./users.js";

type AuthedRequest = Request & { session?: SessionClaims };

export function createApp(config: AppConfig) {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "10kb" }));
  app.use(cookieParser());

  app.use((_req, res, next) => {
    res.set({
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "no-referrer",
    });
    next();
  });

  // CSRF defence for cookie auth: state-changing requests must carry a custom header
  // (cross-site forms can't set one) and, when the browser sends an Origin, it must be allowed.
  app.use((req, res, next) => {
    if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") return next();
    const origin = req.get("origin");
    if (req.get(CSRF_HEADER) !== "XMLHttpRequest" || (origin && !config.allowedOrigins.includes(origin))) {
      return res.status(403).json({ message: "Request blocked." });
    }
    return next();
  });

  const cookieOptions: CookieOptions = {
    httpOnly: true,
    secure: config.secureCookies,
    sameSite: "strict",
    path: "/api",
  };

  const requireSession = (req: AuthedRequest, res: Response, next: NextFunction) => {
    const token: unknown = req.cookies?.[SESSION_COOKIE];
    const session = typeof token === "string" ? verifyToken(config, token) : null;
    if (!session) {
      res.clearCookie(SESSION_COOKIE, cookieOptions);
      return res.status(401).json({ message: "Your session has expired. Please sign in again." });
    }
    req.session = session;
    return next();
  };

  const passwordCipher = createPasswordCipher();
  const loginLimiter = createLoginRateLimiter({ maxAttempts: 5, windowMs: 60_000 });

  app.get("/api/auth/public-key", (_req, res) => {
    res.json({ algorithm: "RSA-OAEP-256", publicKey: passwordCipher.publicKeyBase64 });
  });
  app.post("/api/auth/login", loginLimiter, async (req, res) => {
    const { customerId, encryptedPassword } = (req.body ?? {}) as Record<string, unknown>;
    if (typeof customerId !== "string" || typeof encryptedPassword !== "string" || !customerId.trim() || !encryptedPassword) {
      return res.status(400).json({ message: "Enter your customer ID and password." });
    }
    const password = encryptedPassword.length <= 1024 ? passwordCipher.decrypt(encryptedPassword) : null;
    if (password === null) {
      return res.status(400).json({ message: "Could not read your sign-in request. Please try again." });
    }
    if (!password || customerId.length > 64 || password.length > 128) {
      return res.status(400).json({ message: "Customer ID or password is incorrect." });
    }
    const user = await verifyCredentials(customerId.trim(), password);
    if (!user) {
      return res.status(401).json({ message: "Customer ID or password is incorrect." });
    }
    const { token, session } = issueToken(config, user.customerId, user.displayName);
    res.cookie(SESSION_COOKIE, token, { ...cookieOptions, maxAge: config.sessionDurationMs });
    return res.status(200).json(session);
  });

  app.get("/api/auth/me", requireSession, (req: AuthedRequest, res) => {
    res.json(req.session);
  });

  app.post("/api/auth/logout", (_req, res) => {
    res.clearCookie(SESSION_COOKIE, cookieOptions);
    res.status(204).end();
  });

  app.use("/api", (_req, res) => {
    res.status(404).json({ message: "Not found." });
  });

  // Express recognises error handlers by their four parameters, so `_next` must stay.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const status = typeof error === "object" && error !== null && "status" in error && typeof error.status === "number"
      ? error.status
      : 500;
    if (status >= 500) console.error(error);
    res.status(status).json({ message: status >= 500 ? "Something went wrong." : "Invalid request." });
  });

  return app;
}

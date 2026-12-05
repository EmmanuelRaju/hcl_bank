import cookieParser from "cookie-parser";
import express from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import { HttpError } from "./errors.js";
import {
  requireSession,
  SESSION_IDLE_TIMEOUT_MS,
} from "./middleware/requireSession.js";
import { createAuthRouter } from "./routes/authRoutes.js";
import { createBankingRouter } from "./routes/bankingRoutes.js";
import { createTwilioVerify } from "./services/twilioVerify.js";

export function createApp({
  db,
  twilioVerify = createTwilioVerify(),
  sessionDurationMs = SESSION_IDLE_TIMEOUT_MS,
  secureCookies = process.env.NODE_ENV === "production",
} = {}) {
  if (!db) throw new Error("A SQLite database instance is required.");
  if (!Number.isSafeInteger(sessionDurationMs) || sessionDurationMs < 120_000) {
    throw new Error("Session duration must be at least two minutes.");
  }

  const app = express();
  const requireAuth = requireSession(db, {
    idleTimeoutMs: sessionDurationMs,
    secureCookies,
  });
  app.disable("x-powered-by");
  app.use(helmet());
  app.use(express.json({ limit: "32kb" }));
  app.use(cookieParser());
  app.use(
    "/api",
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 300,
      standardHeaders: "draft-8",
      legacyHeaders: false,
    }),
  );

  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
  app.use(
    "/api",
    createAuthRouter({ db, requireAuth, sessionDurationMs, secureCookies }),
  );
  app.use("/api", createBankingRouter({ db, requireAuth, twilioVerify }));
  app.use("/api", (_req, _res, next) =>
    next(new HttpError(404, "API route not found.")),
  );

  app.use((error, _req, res, next) => {
    void next;
    if (error instanceof HttpError) {
      res.status(error.status).json({ error: error.message });
      return;
    }
    if (error?.type === "entity.parse.failed") {
      res.status(400).json({ error: "Request body must be valid JSON." });
      return;
    }
    console.error("Unhandled API error:", error);
    res
      .status(500)
      .json({ error: "The server could not complete the request." });
  });

  return app;
}

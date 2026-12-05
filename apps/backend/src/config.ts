import { randomBytes } from "node:crypto";

export type AppConfig = {
  port: number;
  jwtSecret: string;
  jwtIssuer: string;
  jwtAudience: string;
  sessionDurationMs: number;
  secureCookies: boolean;
  allowedOrigins: string[];
};

export const SESSION_COOKIE = "mybank_session";
export const CSRF_HEADER = "x-requested-with";
export const MIN_SECRET_LENGTH = 32;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const production = env.NODE_ENV === "production";
  let jwtSecret = env.JWT_SECRET ?? "";
  if (jwtSecret.length < MIN_SECRET_LENGTH) {
    if (production) {
      throw new Error(`JWT_SECRET must be set to at least ${MIN_SECRET_LENGTH} characters in production.`);
    }
    // Development only: a random per-process secret. Sessions end when the server restarts.
    jwtSecret = randomBytes(48).toString("base64url");
    console.warn("JWT_SECRET not set; using a random development secret. Sessions reset on restart.");
  }
  return {
    port: Number(env.PORT ?? 4000),
    jwtSecret,
    jwtIssuer: "mybank-api",
    jwtAudience: "mybank-web",
    sessionDurationMs: 15 * 60 * 1000,
    secureCookies: production,
    allowedOrigins: (env.ALLOWED_ORIGINS ?? "http://localhost:5173,http://127.0.0.1:5173")
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
  };
}

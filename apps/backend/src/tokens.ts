import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import type { AppConfig } from "./config.js";

export type SessionClaims = {
  customerId: string;
  displayName: string;
  expiresAt: number;
  generation: number;
};

export function issueToken(config: AppConfig, customerId: string, displayName: string) {
  const issuedAtSeconds = Math.floor(Date.now() / 1000);
  const expiresInSeconds = Math.floor(config.sessionDurationMs / 1000);
  const token = jwt.sign({ name: displayName }, config.jwtSecret, {
    algorithm: "HS256",
    subject: customerId,
    issuer: config.jwtIssuer,
    audience: config.jwtAudience,
    expiresIn: expiresInSeconds,
    jwtid: randomUUID(),
  });
  const session: SessionClaims = {
    customerId,
    displayName,
    expiresAt: (issuedAtSeconds + expiresInSeconds) * 1000,
    generation: issuedAtSeconds,
  };
  return { token, session };
}

export function verifyToken(config: AppConfig, token: string): SessionClaims | null {
  try {
    const payload = jwt.verify(token, config.jwtSecret, {
      algorithms: ["HS256"],
      issuer: config.jwtIssuer,
      audience: config.jwtAudience,
    });
    if (
      typeof payload !== "object"
      || typeof payload.sub !== "string"
      || typeof payload.name !== "string"
      || typeof payload.exp !== "number"
      || typeof payload.iat !== "number"
    ) {
      return null;
    }
    return {
      customerId: payload.sub,
      displayName: payload.name,
      expiresAt: payload.exp * 1000,
      generation: payload.iat,
    };
  } catch {
    return null;
  }
}

import { createHash } from "node:crypto";
import { HttpError } from "../errors.js";

export const SESSION_COOKIE_NAME = "mybank_session";
export const SESSION_IDLE_TIMEOUT_MS = 2 * 60 * 1000;

export function hashSessionToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

export function requireSession(
  db,
  { idleTimeoutMs = SESSION_IDLE_TIMEOUT_MS, secureCookies = false } = {},
) {
  return (req, res, next) => {
    const token = req.cookies?.[SESSION_COOKIE_NAME];
    if (!token) {
      next(new HttpError(401, "Please sign in to continue."));
      return;
    }

    const tokenHash = hashSessionToken(token);
    const session = db
      .prepare(
        `
      SELECT sessions.user_id, sessions.created_at, sessions.expires_at, users.customer_id, users.display_name, users.email, users.phone_e164
      FROM sessions
      JOIN users ON users.id = sessions.user_id
      WHERE sessions.token_hash = ?
    `,
      )
      .get(tokenHash);

    if (!session) {
      next(new HttpError(401, "Please sign in to continue."));
      return;
    }

    const now = Date.now();
    if (session.expires_at <= now) {
      db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(tokenHash);
      next(new HttpError(401, "Your session expired. Please sign in again."));
      return;
    }

    const expiresAt = now + idleTimeoutMs;
    db.prepare("UPDATE sessions SET expires_at = ? WHERE token_hash = ?").run(
      expiresAt,
      tokenHash,
    );
    res.cookie(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      secure: secureCookies,
      sameSite: "strict",
      path: "/api",
      expires: new Date(expiresAt),
    });
    req.auth = {
      userId: session.user_id,
      customerId: session.customer_id,
      displayName: session.display_name,
      email: session.email,
      phone: session.phone_e164,
      signedInAt: Date.parse(session.created_at),
      expiresAt,
      idleTimeoutMs,
      tokenHash,
    };
    next();
  };
}

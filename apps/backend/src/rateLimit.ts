import type { NextFunction, Request, Response } from "express";

type Options = { maxAttempts: number; windowMs: number; now?: () => number };

// Small in-memory fixed-window limiter per client IP. Fine for a single process;
// use a shared store (e.g. Redis) when running more than one instance.
export function createLoginRateLimiter({ maxAttempts, windowMs, now = Date.now }: Options) {
  const attempts = new Map<string, { count: number; resetAt: number }>();
  return (req: Request, res: Response, next: NextFunction) => {
    const key = req.ip ?? "unknown";
    const current = now();
    for (const [ip, entry] of attempts) {
      if (entry.resetAt <= current) attempts.delete(ip);
    }
    const entry = attempts.get(key) ?? { count: 0, resetAt: current + windowMs };
    entry.count += 1;
    attempts.set(key, entry);
    if (entry.count > maxAttempts) {
      res.set("Retry-After", String(Math.ceil((entry.resetAt - current) / 1000)));
      return res.status(429).json({ message: "Too many sign-in attempts. Please wait a minute and try again." });
    }
    return next();
  };
}

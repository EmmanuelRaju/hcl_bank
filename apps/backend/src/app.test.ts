import jwt from "jsonwebtoken";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import { loadConfig, SESSION_COOKIE } from "./config.js";

const SECRET = "test-secret-that-is-long-enough-for-hs256-signing";
const config = loadConfig({ JWT_SECRET: SECRET, NODE_ENV: "test" });
const credentials = { customerId: "MB-402918", password: "DemoOnly123" };
type App = ReturnType<typeof createApp>;
// Mirrors the browser: fetch the public key, then encrypt with RSA-OAEP / SHA-256.
async function encrypt(app: App, password: string): Promise<string> {
  const { body } = await request(app).get("/api/auth/public-key");
  const key = await crypto.subtle.importKey("spki", Buffer.from(body.publicKey, "base64"), { name: "RSA-OAEP", hash: "SHA-256" }, false, ["encrypt"]);
  return Buffer.from(await crypto.subtle.encrypt({ name: "RSA-OAEP" }, key, new TextEncoder().encode(password))).toString("base64");
}
async function login(app: App, customerId: string, password: string) {
  return request(app).post("/api/auth/login").set(xhr).send({ customerId, encryptedPassword: await encrypt(app, password) });
}
const xhr = { "X-Requested-With": "XMLHttpRequest" };

function sessionCookie(setCookie: string[] | string | undefined): string {
  const cookies = Array.isArray(setCookie) ? setCookie : [setCookie ?? ""];
  const cookie = cookies.find((value) => value.startsWith(`${SESSION_COOKIE}=`));
  if (!cookie) throw new Error("No session cookie set");
  return cookie;
}

describe("auth API", () => {
  it("logs in with valid credentials and sets an HttpOnly, SameSite=Strict JWT cookie", async () => {
    const response = await login(createApp(config), credentials.customerId, credentials.password);
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ customerId: "MB-402918", displayName: "Priya Nair" });
    expect(response.body.expiresAt).toBeGreaterThan(Date.now());
    expect(JSON.stringify(response.body)).not.toContain("DemoOnly123");
    const cookie = sessionCookie(response.headers["set-cookie"]);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Strict/i);
    expect(cookie).toMatch(/Path=\/api/i);
    expect(response.headers["cache-control"]).toBe("no-store");
    const token = cookie.split(";")[0].split("=")[1];
    expect(jwt.verify(token, SECRET)).toMatchObject({ sub: "MB-402918", iss: "mybank-api", aud: "mybank-web" });
  });

  it.each([
    [{ ...credentials, password: "wrong" }, 401],
    [{ ...credentials, customerId: "MB-000000" }, 401],
    [{ ...credentials, customerId: "x".repeat(65) }, 400],
    [{ ...credentials, password: "p".repeat(129) }, 400],
  ])("rejects %j with %i and sets no cookie", async (body, status) => {
    const response = await login(createApp(config), body.customerId, body.password);
    expect(response.status).toBe(status);
    expect(response.headers["set-cookie"]).toBeUndefined();
  });
  it.each([
    [{ customerId: "", encryptedPassword: "" }],
    [{ customerId: 1, encryptedPassword: [] }],
    [{ customerId: "MB-402918", password: "DemoOnly123" }],
    [{ customerId: "MB-402918", encryptedPassword: "not-encrypted" }],
    [{ customerId: "MB-402918", encryptedPassword: "A".repeat(2000) }],
  ])("rejects malformed or plaintext login %j with 400 and sets no cookie", async (body) => {
    const response = await request(createApp(config)).post("/api/auth/login").set(xhr).send(body);
    expect(response.status).toBe(400);
    expect(response.headers["set-cookie"]).toBeUndefined();
  });
  it("rejects a password encrypted for a different server key", async () => {
    const response = await request(createApp(config)).post("/api/auth/login").set(xhr)
      .send({ customerId: credentials.customerId, encryptedPassword: await encrypt(createApp(config), credentials.password) });
    expect(response.status).toBe(400);
  });

  it("blocks state-changing requests without the CSRF header or from a foreign origin", async () => {
    const app = createApp(config);
    expect((await request(app).post("/api/auth/login").send(credentials)).status).toBe(403);
    expect((await request(app).post("/api/auth/login").set(xhr).set("Origin", "https://evil.example").send(credentials)).status).toBe(403);
    expect((await request(app).post("/api/auth/login").set(xhr).set("Origin", "http://localhost:5173").send({ customerId: credentials.customerId, encryptedPassword: await encrypt(app, credentials.password) })).status).toBe(200);
  });

  it("returns the session from /me with a valid cookie and 401 otherwise", async () => {
    const app = createApp(config);
    const signedIn = await login(app, credentials.customerId, credentials.password);
    const cookie = sessionCookie(signedIn.headers["set-cookie"]).split(";")[0];
    const me = await request(app).get("/api/auth/me").set("Cookie", cookie);
    expect(me.status).toBe(200);
    expect(me.body).toEqual(signedIn.body);
    expect((await request(app).get("/api/auth/me")).status).toBe(401);
    expect((await request(app).get("/api/auth/me").set("Cookie", `${SESSION_COOKIE}=garbage`)).status).toBe(401);
  });

  it("rejects tokens that are expired, signed with another secret, or use another algorithm", async () => {
    const app = createApp(config);
    const base = { name: "Priya Nair" };
    const options = { subject: "MB-402918", issuer: "mybank-api", audience: "mybank-web" };
    const tokens = [
      jwt.sign({ ...base, exp: Math.floor(Date.now() / 1000) - 10 }, SECRET, options),
      jwt.sign(base, "a-completely-different-secret-value-1234", { ...options, expiresIn: 60 }),
      jwt.sign(base, SECRET, { ...options, audience: "someone-else", expiresIn: 60 }),
      jwt.sign(base, "", { ...options, algorithm: "none", expiresIn: 60 }),
      jwt.sign({ name: 42 }, SECRET, { ...options, expiresIn: 60 }),
    ];
    for (const token of tokens) {
      const response = await request(app).get("/api/auth/me").set("Cookie", `${SESSION_COOKIE}=${token}`);
      expect(response.status).toBe(401);
    }
  });

  it("clears the cookie on logout", async () => {
    const response = await request(createApp(config)).post("/api/auth/logout").set(xhr);
    expect(response.status).toBe(204);
    expect(sessionCookie(response.headers["set-cookie"])).toMatch(/Expires=Thu, 01 Jan 1970/);
  });

  it("rate limits repeated login attempts", async () => {
    const app = createApp(config);
    const statuses: number[] = [];
    for (let attempt = 0; attempt < 6; attempt += 1) {
      statuses.push((await login(app, credentials.customerId, "nope")).status);
    }
    expect(statuses).toEqual([401, 401, 401, 401, 401, 429]);
  });

  it("returns JSON for malformed bodies and unknown routes", async () => {
    const app = createApp(config);
    const malformed = await request(app).post("/api/auth/login").set(xhr).set("Content-Type", "application/json").send("{bad");
    expect(malformed.status).toBe(400);
    expect(malformed.body).toEqual({ message: "Invalid request." });
    expect((await request(app).get("/api/nothing")).status).toBe(404);
  });
});

describe("loadConfig", () => {
  it("requires a strong JWT_SECRET in production", () => {
    expect(() => loadConfig({ NODE_ENV: "production" })).toThrow(/JWT_SECRET/);
    expect(loadConfig({ NODE_ENV: "production", JWT_SECRET: SECRET }).secureCookies).toBe(true);
  });
});

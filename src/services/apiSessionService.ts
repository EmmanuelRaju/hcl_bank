import type { AxiosInstance } from "axios";
import { isAxiosError } from "axios";
import { apiErrorMessage } from "./apiClient";
import { encryptPassword } from "./passwordEncryption";
import type { DemoCredentials, DemoSession, SessionApi } from "./types";

function isSession(value: unknown): value is DemoSession {
  if (typeof value !== "object" || value === null) return false;
  const session = value as Record<string, unknown>;
  return typeof session.customerId === "string"
    && typeof session.displayName === "string"
    && typeof session.expiresAt === "number"
    && typeof session.generation === "number";
}

function parsePublicKey(value: unknown): string {
  if (typeof value === "object" && value !== null && "publicKey" in value && typeof value.publicKey === "string") {
    return value.publicKey;
  }
  throw new Error("Unexpected public key response.");
}

/**
 * Session backed by the auth API. The JWT lives in an HttpOnly cookie set by the server,
 * so this class never sees the token; it only caches the session details the server returns.
 */
export class ApiSessionService implements SessionApi {
  private session: DemoSession | null = null;

  constructor(
    private readonly http: AxiosInstance,
    private readonly now: () => number = Date.now,
  ) {}

  async signIn(credentials: DemoCredentials): Promise<DemoSession> {
    try {
      // Fetch the public key per sign-in so a server restart (new key pair) never leaves a stale key.
      const { data: keyData } = await this.http.get<unknown>("/auth/public-key");
      const encryptedPassword = await encryptPassword(credentials.password, parsePublicKey(keyData));
      const { data } = await this.http.post<unknown>("/auth/login", {
        customerId: credentials.customerId.trim(),
        encryptedPassword,
      });
      if (!isSession(data)) throw new Error("Unexpected sign-in response.");
      this.session = data;
      return { ...data };
    } catch (error) {
      this.session = null;
      throw new Error(apiErrorMessage(error, "Sign-in failed. Please try again."));
    }
  }

  async restoreSession(): Promise<DemoSession | null> {
    try {
      const { data } = await this.http.get<unknown>("/auth/me");
      this.session = isSession(data) && data.expiresAt > this.now() ? data : null;
    } catch (error) {
      // 401 just means "not signed in". Anything else (server down) also lands on the login page.
      if (!isAxiosError(error) || error.response?.status !== 401) {
        console.warn("Could not restore session", error);
      }
      this.session = null;
    }
    return this.getCurrentSession();
  }

  getCurrentSession(): DemoSession | null {
    if (this.session === null) return null;
    if (this.session.expiresAt <= this.now()) {
      this.session = null;
      return null;
    }
    return { ...this.session };
  }

  endSession(): void {
    this.session = null;
    // Fire and forget: the UI signs out immediately; the server clears the cookie.
    this.http.post("/auth/logout").catch((error: unknown) => {
      console.warn("Sign-out request failed", error);
    });
  }
}

import type { DemoCredentials, DemoSession, SessionApi } from "./types";
export const DEMO_CREDENTIALS: DemoCredentials = {
  customerId: "MB-402918",
  password: "DemoOnly123",
};
export const DEMO_SESSION_DURATION_MS = 15 * 60 * 1000;
export const SESSION_STORAGE_KEY = "mybank:demo:session";

export type SessionStorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function defaultStorage(): SessionStorageLike | null {
  try {
    return globalThis.sessionStorage ?? null;
  } catch {
    // Accessing sessionStorage can throw when storage is blocked by the browser.
    return null;
  }
}

function parseSession(raw: string | null): DemoSession | null {
  if (raw === null) return null;
  try {
    const value = JSON.parse(raw) as Record<string, unknown> | null;
    if (
      typeof value !== "object" || value === null
      || typeof value.customerId !== "string"
      || typeof value.displayName !== "string"
      || typeof value.expiresAt !== "number"
      || typeof value.generation !== "number"
    ) {
      return null;
    }
    return {
      customerId: value.customerId,
      displayName: value.displayName,
      expiresAt: value.expiresAt,
      generation: value.generation,
    };
  } catch {
    return null;
  }
}

export class MockSessionService implements SessionApi {
  private session: DemoSession | null = null;
  private generation = 0;
  constructor(
    private readonly now: () => number = Date.now,
    private readonly storage: SessionStorageLike | null = defaultStorage(),
  ) {
    const restored = this.readStored();
    if (restored !== null && restored.expiresAt > this.now()) {
      this.session = restored;
      this.generation = restored.generation;
    } else if (restored !== null) {
      this.clearStored();
    }
  }
  async signIn(credentials: DemoCredentials): Promise<DemoSession> {
    if (
      credentials.customerId.trim() !== DEMO_CREDENTIALS.customerId
      || credentials.password !== DEMO_CREDENTIALS.password
    ) {
      throw new Error("Customer ID or password is incorrect.");
    }
    this.generation += 1;
    this.session = {
      customerId: DEMO_CREDENTIALS.customerId,
      displayName: "Priya Nair",
      expiresAt: this.now() + DEMO_SESSION_DURATION_MS,
      generation: this.generation,
    };
    this.writeStored(this.session);
    return { ...this.session };
  }
  async restoreSession(): Promise<DemoSession | null> {
    return this.getCurrentSession();
  }
  getCurrentSession(): DemoSession | null {
    if (this.session === null) return null;
    if (this.session.expiresAt <= this.now()) {
      this.endSession();
      return null;
    }
    return { ...this.session };
  }
  endSession(): void {
    this.session = null;
    this.clearStored();
  }
  private readStored(): DemoSession | null {
    try {
      return parseSession(this.storage?.getItem(SESSION_STORAGE_KEY) ?? null);
    } catch {
      return null;
    }
  }
  private writeStored(session: DemoSession): void {
    try {
      this.storage?.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    } catch {
      // Storage full or blocked: the session still works until the tab is refreshed.
    }
  }
  private clearStored(): void {
    try {
      this.storage?.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // Ignore blocked storage; the in-memory session is already cleared.
    }
  }
}

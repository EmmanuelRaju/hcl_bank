import { describe, expect, it, vi } from "vitest";
import {
  DEMO_CREDENTIALS,
  DEMO_SESSION_DURATION_MS,
  MockSessionService,
  SESSION_STORAGE_KEY,
} from "./mockSessionService";
import type { SessionStorageLike } from "./mockSessionService";

describe("MockSessionService", () => {
  it("rejects unknown demo credentials without creating a session", async () => {
    const sessions = new MockSessionService(() => 1_000);

    await expect(
      sessions.signIn({ ...DEMO_CREDENTIALS, customerId: "unknown" }),
    ).rejects.toThrow("Customer ID or password is incorrect.");
    await expect(
      sessions.signIn({ ...DEMO_CREDENTIALS, password: "wrong" }),
    ).rejects.toThrow("Customer ID or password is incorrect.");
    expect(sessions.getCurrentSession()).toBeNull();
  });

  it("creates an in-memory session that expires and can be ended", async () => {
    let now = 1_000;
    const sessions = new MockSessionService(() => now);
    const session = await sessions.signIn({
      customerId: ` ${DEMO_CREDENTIALS.customerId} `,
      password: DEMO_CREDENTIALS.password,
    });

    expect(session).toMatchObject({
      customerId: DEMO_CREDENTIALS.customerId,
      displayName: "Srinivas Vasari",
      expiresAt: now + DEMO_SESSION_DURATION_MS,
      generation: 1,
    });
    expect(sessions.getCurrentSession()).toEqual(session);

    now = session.expiresAt;
    expect(sessions.getCurrentSession()).toBeNull();

    await sessions.signIn(DEMO_CREDENTIALS);
    sessions.endSession();
    expect(sessions.getCurrentSession()).toBeNull();
  });

  describe("sessionStorage persistence", () => {
    function memoryStorage(
      initial: Record<string, string> = {},
    ): SessionStorageLike {
      const items = new Map(Object.entries(initial));
      return {
        getItem: (key) => items.get(key) ?? null,
        setItem: (key, value) => {
          items.set(key, value);
        },
        removeItem: (key) => {
          items.delete(key);
        },
      };
    }

    it("stores the session on sign-in without the password and restores it after a refresh", async () => {
      const storage = memoryStorage();
      const session = await new MockSessionService(() => 1_000, storage).signIn(
        DEMO_CREDENTIALS,
      );
      const stored = storage.getItem(SESSION_STORAGE_KEY);
      expect(stored).not.toContain(DEMO_CREDENTIALS.password);
      const afterRefresh = new MockSessionService(() => 2_000, storage);
      expect(afterRefresh.getCurrentSession()).toEqual(session);
      const next = await afterRefresh.signIn(DEMO_CREDENTIALS);
      expect(next.generation).toBe(session.generation + 1);
    });

    it("removes the stored session on sign-out and on expiry", async () => {
      let now = 1_000;
      const storage = memoryStorage();
      const sessions = new MockSessionService(() => now, storage);
      await sessions.signIn(DEMO_CREDENTIALS);
      sessions.endSession();
      expect(storage.getItem(SESSION_STORAGE_KEY)).toBeNull();
      const session = await sessions.signIn(DEMO_CREDENTIALS);
      now = session.expiresAt;
      expect(sessions.getCurrentSession()).toBeNull();
      expect(storage.getItem(SESSION_STORAGE_KEY)).toBeNull();
    });

    it("drops an expired stored session when restoring", async () => {
      const storage = memoryStorage();
      const session = await new MockSessionService(() => 1_000, storage).signIn(
        DEMO_CREDENTIALS,
      );
      const afterExpiry = new MockSessionService(
        () => session.expiresAt,
        storage,
      );
      expect(afterExpiry.getCurrentSession()).toBeNull();
      expect(storage.getItem(SESSION_STORAGE_KEY)).toBeNull();
    });

    it.each([
      ["invalid JSON", "{not json"],
      ["null", "null"],
      [
        "a wrong shape",
        JSON.stringify({
          customerId: "MB-402918",
          displayName: "x",
          expiresAt: "soon",
          generation: 1,
        }),
      ],
    ])("ignores %s in storage", (_label, raw) => {
      const sessions = new MockSessionService(
        () => 1_000,
        memoryStorage({ [SESSION_STORAGE_KEY]: raw }),
      );
      expect(sessions.getCurrentSession()).toBeNull();
    });

    it("keeps working in memory when storage throws or is unavailable", async () => {
      const failing: SessionStorageLike = {
        getItem: () => {
          throw new Error("blocked");
        },
        setItem: () => {
          throw new Error("blocked");
        },
        removeItem: () => {
          throw new Error("blocked");
        },
      };
      for (const storage of [failing, null]) {
        const sessions = new MockSessionService(() => 1_000, storage);
        expect(sessions.getCurrentSession()).toBeNull();
        await sessions.signIn(DEMO_CREDENTIALS);
        expect(sessions.getCurrentSession()).not.toBeNull();
        sessions.endSession();
        expect(sessions.getCurrentSession()).toBeNull();
      }
    });

    it("falls back to no storage when sessionStorage access throws", () => {
      vi.stubGlobal("sessionStorage", undefined);
      expect(
        new MockSessionService(() => 1_000).getCurrentSession(),
      ).toBeNull();
      Object.defineProperty(globalThis, "sessionStorage", {
        configurable: true,
        get: () => {
          throw new Error("SecurityError");
        },
      });
      try {
        expect(
          new MockSessionService(() => 1_000).getCurrentSession(),
        ).toBeNull();
      } finally {
        vi.unstubAllGlobals();
      }
    });
  });
});

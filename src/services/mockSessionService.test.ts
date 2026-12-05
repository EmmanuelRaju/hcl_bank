import { describe, expect, it } from "vitest";
import {
  DEMO_CREDENTIALS,
  DEMO_SESSION_DURATION_MS,
  MockSessionService,
} from "./mockSessionService";

describe("MockSessionService", () => {
  it("rejects unknown demo credentials without creating a session", async () => {
    const sessions = new MockSessionService(() => 1_000);

    await expect(sessions.signIn({ ...DEMO_CREDENTIALS, customerId: "unknown" }))
      .rejects.toThrow("Customer ID or password is incorrect.");
    await expect(sessions.signIn({ ...DEMO_CREDENTIALS, password: "wrong" }))
      .rejects.toThrow("Customer ID or password is incorrect.");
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
      displayName: "Priya Nair",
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
});

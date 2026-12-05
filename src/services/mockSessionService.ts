import type { DemoCredentials, DemoSession, SessionApi } from "./types";

export const DEMO_CREDENTIALS: DemoCredentials = {
  customerId: "MB-402918",
  password: "DemoOnly123",
};

export const DEMO_SESSION_DURATION_MS = 15 * 60 * 1000;

export class MockSessionService implements SessionApi {
  private session: DemoSession | null = null;
  private generation = 0;

  constructor(private readonly now: () => number = Date.now) {}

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
    return { ...this.session };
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
  }
}

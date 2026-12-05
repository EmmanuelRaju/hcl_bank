import axios, { AxiosError } from "axios";
import type { AxiosResponse, InternalAxiosRequestConfig } from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiClient, apiErrorMessage } from "./apiClient";
import { ApiSessionService } from "./apiSessionService";
import { installFakeAuthApi } from "../test/fakeAuthApi";

const credentials = { customerId: " MB-402918 ", password: "DemoOnly123" };

function httpError(status: number | null, data?: unknown): AxiosError {
  const config = { headers: {} } as InternalAxiosRequestConfig;
  const response = status === null
    ? undefined
    : ({ status, data, statusText: "", headers: {}, config } as AxiosResponse);
  return new AxiosError("failed", "ERR", config, null, response);
}

describe("apiClient", () => {
  it("sends credentials and the CSRF header to the same-origin /api base", () => {
    expect(apiClient.defaults.baseURL).toBe("/api");
    expect(apiClient.defaults.withCredentials).toBe(true);
    expect(apiClient.defaults.headers["X-Requested-With"]).toBe("XMLHttpRequest");
  });

  it("turns API errors into user-facing messages", () => {
    expect(apiErrorMessage(httpError(401, { message: "Nope." }), "fallback")).toBe("Nope.");
    expect(apiErrorMessage(httpError(500, "<html>"), "fallback")).toBe("fallback");
    expect(apiErrorMessage(httpError(500, { message: 42 }), "fallback")).toBe("fallback");
    expect(apiErrorMessage(httpError(null), "fallback")).toMatch(/Can't reach the bank service/);
    expect(apiErrorMessage(new Error("plain"), "fallback")).toBe("fallback");
  });
});

describe("ApiSessionService", () => {
  const fakes: ReturnType<typeof installFakeAuthApi>[] = [];
  afterEach(() => {
    fakes.splice(0).forEach((fake) => fake.restore());
  });
  function setup(now: () => number = Date.now) {
    const http = axios.create({ headers: { "X-Requested-With": "XMLHttpRequest" } });
    const fake = installFakeAuthApi(http);
    fakes.push(fake);
    return { http, fake, sessions: new ApiSessionService(http, now) };
  }

  it("signs in through the API with a trimmed customer ID", async () => {
    const { fake, sessions } = setup();
    const session = await sessions.signIn(credentials);
    expect(session).toMatchObject({ customerId: "MB-402918", displayName: "Priya Nair" });
    expect(sessions.getCurrentSession()).toEqual(session);
    expect(fake.state.signedIn).toBe(true);
  });

  it("never sends the plaintext password; it sends RSA-encrypted ciphertext", async () => {
    const { fake, sessions } = setup();
    await sessions.signIn(credentials);
    expect(fake.state.requests.slice(0, 2)).toEqual(["GET /auth/public-key", "POST /auth/login"]);
    expect(fake.state.loginBodies[0]).not.toContain("DemoOnly123");
    expect(JSON.parse(fake.state.loginBodies[0])).toEqual({
      customerId: "MB-402918",
      encryptedPassword: expect.any(String),
    });
  });

  it("surfaces the API error message and clears any session when sign-in fails", async () => {
    const { sessions } = setup();
    await sessions.signIn(credentials);
    await expect(sessions.signIn({ ...credentials, password: "wrong" }))
      .rejects.toThrow("Customer ID or password is incorrect.");
    expect(sessions.getCurrentSession()).toBeNull();
  });

  it("rejects a malformed sign-in response", async () => {
    const { http, sessions } = setup();
    vi.spyOn(http, "post").mockResolvedValue({ data: { customerId: "MB-402918" } });
    await expect(sessions.signIn(credentials)).rejects.toThrow("Sign-in failed. Please try again.");
  });

  it("restores the session from /auth/me and returns null when not signed in", async () => {
    const { http, sessions } = setup();
    await expect(sessions.restoreSession()).resolves.toBeNull();
    const session = await sessions.signIn(credentials);
    const afterRefresh = new ApiSessionService(http);
    await expect(afterRefresh.restoreSession()).resolves.toEqual(session);
  });

  it("ignores expired or malformed /auth/me data and logs unexpected failures", async () => {
    const { http, sessions } = setup();
    const get = vi.spyOn(http, "get");
    get.mockResolvedValueOnce({ data: { customerId: "MB-402918", displayName: "x", expiresAt: 0, generation: 1 } });
    await expect(sessions.restoreSession()).resolves.toBeNull();
    get.mockResolvedValueOnce({ data: null });
    await expect(sessions.restoreSession()).resolves.toBeNull();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    get.mockRejectedValueOnce(httpError(null));
    await expect(sessions.restoreSession()).resolves.toBeNull();
    get.mockRejectedValueOnce(new Error("boom"));
    await expect(sessions.restoreSession()).resolves.toBeNull();
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it("expires the cached session locally at expiresAt", async () => {
    let now = Date.now();
    const { sessions } = setup(() => now);
    const session = await sessions.signIn(credentials);
    now = session.expiresAt;
    expect(sessions.getCurrentSession()).toBeNull();
  });

  it("clears the session immediately and calls logout, tolerating failures", async () => {
    const { http, fake, sessions } = setup();
    await sessions.signIn(credentials);
    sessions.endSession();
    expect(sessions.getCurrentSession()).toBeNull();
    await vi.waitFor(() => expect(fake.state.signedIn).toBe(false));

    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(http, "post").mockRejectedValueOnce(httpError(null));
    sessions.endSession();
    await vi.waitFor(() => expect(warn).toHaveBeenCalledWith("Sign-out request failed", expect.anything()));
  });
});

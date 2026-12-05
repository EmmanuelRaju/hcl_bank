import { AxiosError, AxiosHeaders } from "axios";
import type { AxiosAdapter, AxiosInstance, AxiosResponse, InternalAxiosRequestConfig } from "axios";

// Real RSA-OAEP key pair, so tests prove the client encrypts and never sends the plaintext password.
// Generated once and shared: 2048-bit key generation is slow enough to time out UI tests if repeated.
let sharedKeys: Promise<CryptoKeyPair> | undefined;
const getKeys = () => (sharedKeys ??= crypto.subtle.generateKey(
  { name: "RSA-OAEP", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
  true,
  ["encrypt", "decrypt"],
) as Promise<CryptoKeyPair>);
/** Await this in `beforeAll` so key generation does not count against a test's UI wait timeout. */
export async function prepareFakeAuthApi(): Promise<void> {
  await getKeys();
}
/**
 * In-memory stand-in for the backend auth API, plugged into axios as an adapter.
 * `signedIn` plays the role of the HttpOnly session cookie, so it survives an App remount
 * the same way the real cookie survives a page refresh.
 */
export function installFakeAuthApi(client: AxiosInstance) {
  const publicKeyBase64 = async () => {
    const spki = new Uint8Array(await crypto.subtle.exportKey("spki", (await getKeys()).publicKey));
    return btoa(String.fromCharCode(...spki));
  };
  const decryptPassword = async (encrypted: string) => {
    const bytes = Uint8Array.from(atob(encrypted), (char) => char.charCodeAt(0));
    return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "RSA-OAEP" }, (await getKeys()).privateKey, bytes));
  };
  const state = { signedIn: false, generation: 0, expiresAt: 0, requests: [] as string[], loginBodies: [] as string[] };

  const respond = (config: InternalAxiosRequestConfig, status: number, data: unknown): Promise<AxiosResponse> => {
    const response: AxiosResponse = { data, status, statusText: String(status), headers: {}, config };
    if (status >= 400) {
      return Promise.reject(new AxiosError(`HTTP ${status}`, "ERR_BAD_REQUEST", config, null, response));
    }
    return Promise.resolve(response);
  };

  const session = () => ({
    customerId: "MB-402918",
    displayName: "Priya Nair",
    expiresAt: state.expiresAt,
    generation: state.generation,
  });

  const adapter: AxiosAdapter = async (config) => {
    const route = `${config.method?.toUpperCase()} ${config.url}`;
    state.requests.push(route);
    const headers = AxiosHeaders.from(config.headers);
    if (config.method !== "get" && headers.get("X-Requested-With") !== "XMLHttpRequest") {
      return respond(config, 403, { message: "Request blocked." });
    }
    if (route === "GET /auth/public-key") {
      return respond(config, 200, { algorithm: "RSA-OAEP-256", publicKey: await publicKeyBase64() });
    }
    if (route === "POST /auth/login") {
      const body = JSON.parse(String(config.data ?? "{}")) as { customerId?: string; encryptedPassword?: string; password?: string };
      state.loginBodies.push(String(config.data));
      const password = body.encryptedPassword ? await decryptPassword(body.encryptedPassword) : body.password;
      if (body.customerId !== "MB-402918" || password !== "DemoOnly123" || body.password !== undefined) {
        return respond(config, 401, { message: "Customer ID or password is incorrect." });
      }
      state.signedIn = true;
      state.generation += 1;
      state.expiresAt = Date.now() + 15 * 60 * 1000;
      return respond(config, 200, session());
    }
    if (route === "GET /auth/me") {
      return state.signedIn
        ? respond(config, 200, session())
        : respond(config, 401, { message: "Your session has expired. Please sign in again." });
    }
    if (route === "POST /auth/logout") {
      state.signedIn = false;
      return respond(config, 204, "");
    }
    return respond(config, 404, { message: "Not found." });
  };

  const previous = client.defaults.adapter;
  client.defaults.adapter = adapter;
  return {
    state,
    restore: () => {
      client.defaults.adapter = previous;
    },
  };
}

import axios, { isAxiosError } from "axios";

// Same-origin "/api" by default. In development, Vite proxies it to the backend (see vite.config.ts),
// so the HttpOnly session cookie stays first-party.
export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? "/api",
  withCredentials: true,
  timeout: 10_000,
  headers: {
    Accept: "application/json",
    // The backend rejects state-changing requests without this header (CSRF defence).
    "X-Requested-With": "XMLHttpRequest",
  },
});

export function apiErrorMessage(error: unknown, fallback: string): string {
  if (isAxiosError(error)) {
    if (!error.response) return "Can't reach the bank service. Check your connection and try again.";
    const data: unknown = error.response.data;
    if (typeof data === "object" && data !== null && "message" in data && typeof data.message === "string") {
      return data.message;
    }
  }
  return fallback;
}

import type { Beneficiary, TransferDraft } from "../domain/types";
import type {
  AccountSnapshot,
  DemoCredentials,
  OtpMethod,
  TransferReceipt,
} from "./types";

type SessionResponse = {
  customerId: string;
  displayName: string;
  email: string;
  phone: string | null;
  expiresAt: number;
  idleTimeoutMs: number;
  signedInAt: number;
};

export type RegistrationInput = {
  name: string;
  phone: string;
  email: string;
  accountType: string;
  password: string;
  consent: boolean;
};

export type RegistrationResult = {
  customerId: string;
};

export type AuthSession = SessionResponse;

export type ApiOtpChallenge = {
  challengeId: string;
  expiresAt: number;
  method: OtpMethod;
  demoCode?: string;
};

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      credentials: "same-origin",
      headers: {
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...init.headers,
      },
    });
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error(
        "Cannot reach the My Bank API. Start it with `npm run dev:server`.",
      );
    }
    throw error;
  }

  if (response.status === 204) return undefined as T;
  const body: unknown = await response.json();
  if (!response.ok) {
    const message =
      typeof body === "object" &&
      body !== null &&
      "error" in body &&
      typeof body.error === "string"
        ? body.error
        : `The API request failed with status ${response.status}.`;
    throw new ApiError(message, response.status);
  }
  return body as T;
}

function jsonBody(value: unknown): string {
  return JSON.stringify(value);
}

export const authApi = {
  register(input: RegistrationInput): Promise<RegistrationResult> {
    return request("/api/auth/register", {
      method: "POST",
      body: jsonBody(input),
    });
  },

  async signIn(credentials: DemoCredentials): Promise<AuthSession> {
    const result = await request<{ session: AuthSession }>("/api/auth/login", {
      method: "POST",
      body: jsonBody(credentials),
    });
    return result.session;
  },

  async getCurrentSession(): Promise<AuthSession | null> {
    try {
      const result = await request<{ session: AuthSession }>(
        "/api/auth/session",
      );
      return result.session;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return null;
      throw error;
    }
  },

  endSession(): Promise<void> {
    return request("/api/auth/logout", { method: "DELETE" });
  },

  keepAlive(): Promise<{ expiresAt: number; idleTimeoutMs: number }> {
    return request("/api/auth/heartbeat", { method: "POST" });
  },
};

export const bankingApi = {
  getSnapshot(): Promise<AccountSnapshot> {
    return request("/api/account/snapshot", { cache: "no-store" });
  },

  addBeneficiary(value: Omit<Beneficiary, "id">): Promise<AccountSnapshot> {
    return request("/api/beneficiaries", {
      method: "POST",
      body: jsonBody(value),
    });
  },

  updateBeneficiary(value: Beneficiary): Promise<AccountSnapshot> {
    return request(`/api/beneficiaries/${encodeURIComponent(value.id)}`, {
      method: "PUT",
      body: jsonBody(value),
    });
  },

  removeBeneficiary(id: number): Promise<AccountSnapshot> {
    return request(`/api/beneficiaries/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  },

  requestOtp(method: OtpMethod): Promise<ApiOtpChallenge> {
    return request("/api/transfers/otp", {
      method: "POST",
      body: jsonBody({ method }),
    });
  },

  completeTransfer(
    draft: TransferDraft,
    challengeId: string,
    otp: string,
  ): Promise<TransferReceipt> {
    return request("/api/transfers", {
      method: "POST",
      body: jsonBody({ draft, challengeId, otp }),
    });
  },
};

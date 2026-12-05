import { apiClient } from "./apiClient";
import { ApiSessionService } from "./apiSessionService";
import { MockBankingService } from "./mockBankingService";

// Sign-in goes to the real auth API (JWT in an HttpOnly cookie).
// Banking operations are still the in-memory mock, guarded by that session.
export const sessionService = new ApiSessionService(apiClient);
export const mockBankingService = new MockBankingService(sessionService);

import { MockBankingService } from "./mockBankingService";
import { MockSessionService } from "./mockSessionService";

export const mockSessionService = new MockSessionService();
export const mockBankingService = new MockBankingService(mockSessionService);

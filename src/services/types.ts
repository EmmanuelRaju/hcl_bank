import type { Beneficiary, Transaction, TransferDraft } from "../domain/types";

export type DemoCredentials = {
  customerId: string;
  password: string;
};

export type DemoSession = {
  customerId: string;
  displayName: string;
  expiresAt: number;
  generation: number;
};

export type OtpMethod = "sms" | "email";

export type DemoOtpChallenge = {
  challengeId: string;
  expiresAt: number;
  demoCode: string;
  method: OtpMethod;
};

export type AccountSnapshot = {
  balance: number;
  accountNumber: string;
  accountType: string;
  transactions: Transaction[];
  beneficiaries: Beneficiary[];
};

export type TransferReceipt = {
  snapshot: AccountSnapshot;
  confirmation: string;
};

export type SessionApi = {
  signIn(credentials: DemoCredentials): Promise<DemoSession>;
  /** Asks the backend (or storage) for an existing session, e.g. after a page refresh. */
  restoreSession(): Promise<DemoSession | null>;
  getCurrentSession(): DemoSession | null;
  endSession(): void;
};

export type MockBankingApi = {
  getSnapshot(): Promise<AccountSnapshot>;
  addBeneficiary(value: Omit<Beneficiary, "id">): Promise<AccountSnapshot>;
  updateBeneficiary(value: Beneficiary): Promise<AccountSnapshot>;
  removeBeneficiary(id: number): Promise<AccountSnapshot>;
  requestOtp(method: OtpMethod): Promise<DemoOtpChallenge>;
  completeTransfer(
    draft: TransferDraft,
    challengeId: string,
    otp: string,
  ): Promise<TransferReceipt>;
  reset(): void;
};

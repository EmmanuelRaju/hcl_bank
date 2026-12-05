import type { Beneficiary, TransferDraft } from "../domain/types";
import {
  initialBalance,
  initialBeneficiaries,
  initialTransactions,
} from "../domain/demoData";
import { formatMoney } from "../domain/format";
import { validateTransfer } from "../domain/transfer";
import type {
  AccountSnapshot,
  DemoOtpChallenge,
  MockBankingApi,
  OtpMethod,
  SessionApi,
  TransferReceipt,
} from "./types";

export const DEMO_OTP = "123456";
export const DEMO_OTP_DURATION_MS = 5 * 60 * 1000;
export const DEMO_DAILY_TRANSFER_LIMIT = 10_000;

type ActiveChallenge = DemoOtpChallenge & {
  sessionGeneration: number;
  code: string;
};

function initialSnapshot(): AccountSnapshot {
  return {
    balance: initialBalance,
    accountNumber: "4021 8840 1923",
    accountType: "Everyday Current Account",
    transactions: initialTransactions.map((transaction) => ({
      ...transaction,
    })),
    beneficiaries: initialBeneficiaries.map((beneficiary) => ({
      ...beneficiary,
    })),
  };
}

function copySnapshot(snapshot: AccountSnapshot): AccountSnapshot {
  return {
    balance: snapshot.balance,
    accountNumber: snapshot.accountNumber,
    accountType: snapshot.accountType,
    transactions: snapshot.transactions.map((transaction) => ({
      ...transaction,
    })),
    beneficiaries: snapshot.beneficiaries.map((beneficiary) => ({
      ...beneficiary,
    })),
  };
}

function formatDemoDate(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export class MockBankingService implements MockBankingApi {
  private snapshot = initialSnapshot();
  private activeChallenge: ActiveChallenge | null = null;
  private nextChallengeId = 0;

  constructor(
    private readonly sessions: SessionApi,
    private readonly now: () => number = Date.now,
  ) {}

  async getSnapshot(): Promise<AccountSnapshot> {
    this.requireSession();
    return copySnapshot(this.snapshot);
  }

  async addBeneficiary(
    value: Omit<Beneficiary, "id">,
  ): Promise<AccountSnapshot> {
    this.requireSession();
    const name = value.name.trim();
    const account = value.account.trim();
    if (!name || name.length > 100 || !account || account.length > 34) {
      throw new Error("Enter a valid beneficiary name and account number.");
    }

    const nextId =
      this.snapshot.beneficiaries.reduce(
        (maxId, beneficiary) => Math.max(maxId, beneficiary.id),
        0,
      ) + 1;
    this.snapshot.beneficiaries.push({
      id: nextId,
      name,
      account,
      remarks: value.remarks.trim().slice(0, 100),
    });
    return copySnapshot(this.snapshot);
  }

  async updateBeneficiary(value: Beneficiary): Promise<AccountSnapshot> {
    this.requireSession();
    const index = this.snapshot.beneficiaries.findIndex(
      (beneficiary) => beneficiary.id === value.id,
    );
    if (index < 0) throw new Error("That beneficiary could not be found.");

    const name = value.name.trim();
    const account = value.account.trim();
    if (!name || name.length > 100 || !account || account.length > 34) {
      throw new Error("Enter a valid beneficiary name and account number.");
    }

    this.snapshot.beneficiaries[index] = {
      id: value.id,
      name,
      account,
      remarks: value.remarks.trim().slice(0, 100),
    };
    return copySnapshot(this.snapshot);
  }

  async removeBeneficiary(id: number): Promise<AccountSnapshot> {
    this.requireSession();
    const remaining = this.snapshot.beneficiaries.filter(
      (beneficiary) => beneficiary.id !== id,
    );
    if (remaining.length === this.snapshot.beneficiaries.length) {
      throw new Error("That beneficiary could not be found.");
    }
    this.snapshot.beneficiaries = remaining;
    return copySnapshot(this.snapshot);
  }

  async requestOtp(method: OtpMethod): Promise<DemoOtpChallenge> {
    const session = this.requireSession();
    this.nextChallengeId += 1;
    const challenge: ActiveChallenge = {
      challengeId: `demo-otp-${this.nextChallengeId}`,
      expiresAt: this.now() + DEMO_OTP_DURATION_MS,
      demoCode: DEMO_OTP,
      method,
      sessionGeneration: session.generation,
      code: DEMO_OTP,
    };
    this.activeChallenge = challenge;
    return {
      challengeId: challenge.challengeId,
      expiresAt: challenge.expiresAt,
      demoCode: challenge.demoCode,
      method: challenge.method,
    };
  }

  async completeTransfer(
    draft: TransferDraft,
    challengeId: string,
    otp: string,
  ): Promise<TransferReceipt> {
    const session = this.requireSession();
    const challenge = this.activeChallenge;
    if (
      challenge === null ||
      challenge.challengeId !== challengeId ||
      challenge.sessionGeneration !== session.generation ||
      challenge.expiresAt <= this.now()
    ) {
      this.activeChallenge = null;
      throw new Error("That passcode is incorrect or expired.");
    }
    if (draft.amount > DEMO_DAILY_TRANSFER_LIMIT) {
      throw new Error("Transfer exceeds the ₹10,000.00 demo daily limit.");
    }

    const validationError = validateTransfer({
      beneficiaryId: draft.beneficiaryId,
      amount: String(draft.amount),
      balance: this.snapshot.balance,
      otp,
      otpSent: true,
    });
    if (validationError) throw new Error(validationError);
    if (otp !== challenge.code)
      throw new Error("That passcode is incorrect or expired.");

    const recipient = this.snapshot.beneficiaries.find(
      (beneficiary) => beneficiary.id === draft.beneficiaryId,
    );
    if (!recipient) throw new Error("This beneficiary is no longer available.");

    this.snapshot.balance -= draft.amount;
    this.snapshot.transactions = [
      {
        date: formatDemoDate(this.now()),
        reference: recipient.account,
        remarks: `Transfer to ${recipient.name} — ${draft.remarks.trim() || "Fund transfer"}`,
        type: "DR",
        amount: draft.amount,
      },
      ...this.snapshot.transactions.slice(0, 9),
    ];
    this.activeChallenge = null;
    return {
      snapshot: copySnapshot(this.snapshot),
      confirmation: `${formatMoney(draft.amount)} sent to ${recipient.name}`,
    };
  }

  reset(): void {
    this.snapshot = initialSnapshot();
    this.activeChallenge = null;
    this.nextChallengeId = 0;
  }

  private requireSession() {
    const session = this.sessions.getCurrentSession();
    if (session === null)
      throw new Error("Your demo session expired. Please sign in again.");
    return session;
  }
}

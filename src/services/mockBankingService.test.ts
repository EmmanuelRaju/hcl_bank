import { describe, expect, it } from "vitest";
import { initialBalance } from "../domain/demoData";
import {
  DEMO_DAILY_TRANSFER_LIMIT,
  DEMO_OTP,
  DEMO_OTP_DURATION_MS,
  MockBankingService,
} from "./mockBankingService";
import { DEMO_CREDENTIALS, MockSessionService } from "./mockSessionService";
import type { TransferDraft } from "../domain/types";

const draft: TransferDraft = {
  beneficiaryId: 1,
  amount: 125,
  remarks: "  Demo payment  ",
};

async function createServices(now: () => number = () => 1_000) {
  const sessions = new MockSessionService(now);
  const banking = new MockBankingService(sessions, now);
  await sessions.signIn(DEMO_CREDENTIALS);
  return { sessions, banking };
}

describe("MockBankingService", () => {
  it("requires a valid in-memory session for data access", async () => {
    const banking = new MockBankingService(new MockSessionService(() => 1_000), () => 1_000);
    await expect(banking.getSnapshot()).rejects.toThrow("Your demo session expired.");
  });

  it("returns isolated account snapshots and performs beneficiary operations", async () => {
    const { banking } = await createServices();
    const original = await banking.getSnapshot();
    original.beneficiaries[0].name = "Modified copy";
    original.transactions.length = 0;
    expect((await banking.getSnapshot()).beneficiaries[0].name).toBe("Aarav Mehta");
    expect((await banking.getSnapshot()).transactions).toHaveLength(10);

    const added = await banking.addBeneficiary({
      name: "  Robin Banks ",
      account: "  4123 0000 9000 ",
      remarks: "  Weekend trip  ",
    });
    expect(added.beneficiaries.at(-1)).toEqual({
      id: 5,
      name: "Robin Banks",
      account: "4123 0000 9000",
      remarks: "Weekend trip",
    });

    const updated = await banking.updateBeneficiary({
      id: 5,
      name: "Robin B.",
      account: "4123 0000 9000",
      remarks: "",
    });
    expect(updated.beneficiaries.at(-1)?.name).toBe("Robin B.");

    const removed = await banking.removeBeneficiary(5);
    expect(removed.beneficiaries).toHaveLength(4);
    await expect(banking.updateBeneficiary({
      id: 99, name: "Missing", account: "123", remarks: "",
    })).rejects.toThrow("That beneficiary could not be found.");
    await expect(banking.removeBeneficiary(99))
      .rejects.toThrow("That beneficiary could not be found.");
  });

  it("rejects invalid beneficiary names and account numbers", async () => {
    const { banking } = await createServices();
    const invalidValues = [
      { name: "", account: "123" },
      { name: "n".repeat(101), account: "123" },
      { name: "Valid", account: "" },
      { name: "Valid", account: "a".repeat(35) },
    ];

    for (const value of invalidValues) {
      await expect(banking.addBeneficiary({ ...value, remarks: "" }))
        .rejects.toThrow("Enter a valid beneficiary name and account number.");
    }
    await expect(banking.updateBeneficiary({
      id: 1, name: " ", account: "123", remarks: "",
    })).rejects.toThrow("Enter a valid beneficiary name and account number.");
  });

  it("issues delivery-specific OTP challenges and rejects mismatched or expired challenges", async () => {
    let now = 1_000;
    const { banking } = await createServices(() => now);
    const emailChallenge = await banking.requestOtp("email");
    expect(emailChallenge).toMatchObject({
      method: "email",
      demoCode: DEMO_OTP,
      expiresAt: now + DEMO_OTP_DURATION_MS,
    });
    await expect(banking.completeTransfer(draft, "wrong-id", DEMO_OTP))
      .rejects.toThrow("passcode is incorrect or expired");

    const expiredChallenge = await banking.requestOtp("sms");
    now = expiredChallenge.expiresAt;
    await expect(banking.completeTransfer(draft, expiredChallenge.challengeId, DEMO_OTP))
      .rejects.toThrow("passcode is incorrect or expired");
  });

  it("scopes OTP challenges to their original session generation", async () => {
    const { sessions, banking } = await createServices();
    const challenge = await banking.requestOtp("sms");
    sessions.endSession();
    await sessions.signIn(DEMO_CREDENTIALS);

    await expect(banking.completeTransfer(draft, challenge.challengeId, DEMO_OTP))
      .rejects.toThrow("passcode is incorrect or expired");
  });

  it("validates transfer limits and OTP before updating the sample account", async () => {
    const { banking } = await createServices();

    const challenge = await banking.requestOtp("sms");
    await expect(banking.completeTransfer(
      { ...draft, amount: DEMO_DAILY_TRANSFER_LIMIT + 1 },
      challenge.challengeId,
      DEMO_OTP,
    )).rejects.toThrow("demo daily limit");
    await expect(banking.completeTransfer(draft, challenge.challengeId, "000000"))
      .rejects.toThrow("passcode is incorrect");
    await expect(banking.completeTransfer(
      { ...draft, beneficiaryId: 0 },
      challenge.challengeId,
      DEMO_OTP,
    )).rejects.toThrow("Choose a beneficiary");
    await banking.completeTransfer(
      { ...draft, amount: 8_000 },
      challenge.challengeId,
      DEMO_OTP,
    );
    const lowBalanceChallenge = await banking.requestOtp("sms");
    await expect(banking.completeTransfer(
      { ...draft, amount: 5_000 },
      lowBalanceChallenge.challengeId,
      DEMO_OTP,
    )).rejects.toThrow("not enough available funds");

    const finalChallenge = await banking.requestOtp("sms");
    const receipt = await banking.completeTransfer(
      { ...draft, remarks: "  " },
      finalChallenge.challengeId,
      DEMO_OTP,
    );
    expect(receipt.confirmation).toBe("₹125.00 sent to Aarav Mehta");
    expect(receipt.snapshot.balance).toBe(initialBalance - 8_000 - draft.amount);
    expect(receipt.snapshot.transactions[0].remarks).toBe("Transfer to Aarav Mehta — Fund transfer");
    await expect(banking.completeTransfer(draft, finalChallenge.challengeId, DEMO_OTP))
      .rejects.toThrow("passcode is incorrect or expired");
  });

  it("rejects a transfer when its beneficiary is removed before confirmation", async () => {
    const { banking } = await createServices();
    const challenge = await banking.requestOtp("sms");
    await banking.removeBeneficiary(draft.beneficiaryId);

    await expect(banking.completeTransfer(draft, challenge.challengeId, DEMO_OTP))
      .rejects.toThrow("beneficiary is no longer available");
  });

  it("resets sample data and discards pending OTP challenges", async () => {
    const { banking } = await createServices();
    await banking.requestOtp("sms");
    await banking.addBeneficiary({ name: "Robin", account: "123", remarks: "" });
    banking.reset();

    const snapshot = await banking.getSnapshot();
    expect(snapshot.balance).toBe(initialBalance);
    expect(snapshot.beneficiaries).toHaveLength(4);
  });
});

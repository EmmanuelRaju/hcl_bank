import type { TransferValidationInput } from "./types";

export type TransferError =
  | "Choose a beneficiary to continue."
  | "Enter a valid amount with up to 2 decimal places."
  | "There are not enough available funds for this transfer."
  | "Send a one-time passcode before confirming the transfer."
  | "That passcode is incorrect or expired.";

export const validateTransfer = (
  input: TransferValidationInput,
): TransferError | null => {
  if (!input.beneficiaryId) return "Choose a beneficiary to continue.";

  const amount = Number(input.amount);
  if (
    !Number.isFinite(amount) ||
    amount <= 0 ||
    !/^\d+(\.\d{1,2})?$/.test(input.amount)
  ) {
    return "Enter a valid amount with up to 2 decimal places.";
  }
  if (amount > input.balance)
    return "There are not enough available funds for this transfer.";
  if (!input.otpSent)
    return "Send a one-time passcode before confirming the transfer.";
  if (!/^\d{6}$/.test(input.otp))
    return "That passcode is incorrect or expired.";
  return null;
};

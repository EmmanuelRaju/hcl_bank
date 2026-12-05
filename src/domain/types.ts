export type Screen = "dashboard" | "account" | "transfer" | "beneficiaries";
export type TransactionType = "CR" | "DR";

export type Transaction = {
  date: string;
  reference: string;
  remarks: string;
  type: TransactionType;
  amount: number;
};

export type Beneficiary = {
  id: number;
  name: string;
  account: string;
  remarks: string;
};

export type TransferDraft = {
  beneficiaryId: number;
  amount: number;
  remarks: string;
};

export type TransferValidationInput = {
  beneficiaryId: number;
  amount: string;
  balance: number;
  otp: string;
  otpSent: boolean;
};

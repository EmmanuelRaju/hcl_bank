import type { Beneficiary, Transaction } from "./types";

export const initialTransactions: Transaction[] = [
  { date: "04 Dec 2026", reference: "4021 8840 1923", remarks: "Salary deposit — Albion Tech Ltd", type: "CR", amount: 3850 },
  { date: "02 Dec 2026", reference: "4021 8840 1923", remarks: "Waitrose Supermarket London", type: "DR", amount: 84.2 },
  { date: "01 Dec 2026", reference: "4092 1184 7720", remarks: "Transfer to Aarav Mehta — December rent", type: "DR", amount: 1250 },
  { date: "28 Nov 2026", reference: "4088 3310 5541", remarks: "Freelance UX review — Elena Rostova", type: "CR", amount: 420 },
  { date: "25 Nov 2026", reference: "4021 8840 1923", remarks: "Transport for London — Monthly pass", type: "DR", amount: 164.5 },
  { date: "21 Nov 2026", reference: "4011 9042 3109", remarks: "Transfer to Marcus Vance — Rail split", type: "DR", amount: 92 },
  { date: "18 Nov 2026", reference: "4021 8840 1923", remarks: "John Lewis refund — Homeware", type: "CR", amount: 65 },
  { date: "15 Nov 2026", reference: "4021 8840 1923", remarks: "Octopus Energy — Electricity", type: "DR", amount: 118.4 },
  { date: "12 Nov 2026", reference: "4005 7120 8894", remarks: "Thames Water Ltd — Direct Debit", type: "DR", amount: 48 },
  { date: "10 Nov 2026", reference: "4021 8840 1923", remarks: "Interest credit — Loyalty bonus", type: "CR", amount: 18.75 },
];

export const initialBeneficiaries: Beneficiary[] = [
  { id: 1, name: "Aarav Mehta", account: "4092 1184 7720", remarks: "Flat rent & utilities" },
  { id: 2, name: "Elena Rostova", account: "4088 3310 5541", remarks: "Design studio invoice" },
  { id: 3, name: "Marcus Vance", account: "4011 9042 3109", remarks: "Shared travel fund" },
  { id: 4, name: "Thames Water Ltd", account: "4005 7120 8894", remarks: "Monthly utility bill" },
];

export const initialBalance = 12480.5;

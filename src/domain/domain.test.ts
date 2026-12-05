import { describe, expect, it } from "vitest";
import {
  initialBalance,
  initialBeneficiaries,
  initialTransactions,
} from "./demoData";
import {
  filterTransactions,
  formatMoney,
  formatSignedInAt,
  getTimeBasedGreeting,
} from "./format";
import { validateTransfer } from "./transfer";
import type { Transaction } from "./types";

describe("formatMoney", () => {
  it("formats INR with Indian digit grouping and two fractional digits", () => {
    expect(formatMoney(12480.5)).toBe("₹12,480.50");
    expect(formatMoney(1234567.5)).toBe("₹12,34,567.50");
  });
});

describe("formatSignedInAt", () => {
  it("formats the sign-in timestamp in IST across a UTC date boundary", () => {
    expect(formatSignedInAt(Date.parse("2026-12-03T20:00:00.000Z"))).toBe(
      "04 Dec 2026, 01:30 am IST",
    );
  });
});

describe("getTimeBasedGreeting", () => {
  it("uses the time of day in IST", () => {
    expect(getTimeBasedGreeting(Date.parse("2026-12-05T06:29:00.000Z"))).toBe(
      "Good morning",
    );
    expect(getTimeBasedGreeting(Date.parse("2026-12-05T06:30:00.000Z"))).toBe(
      "Good afternoon",
    );
    expect(getTimeBasedGreeting(Date.parse("2026-12-05T11:29:00.000Z"))).toBe(
      "Good afternoon",
    );
    expect(getTimeBasedGreeting(Date.parse("2026-12-05T11:30:00.000Z"))).toBe(
      "Good evening",
    );
  });
});

describe("filterTransactions", () => {
  it("filters by query and transaction type without changing case sensitivity", () => {
    const result = filterTransactions(initialTransactions, {
      query: "  SALARY ",
      type: "CR",
      fromDate: "",
      toDate: "",
    });

    expect(result).toHaveLength(1);
    expect(result[0].remarks).toContain("Salary deposit");
  });

  it("returns an empty result when the text or type do not match", () => {
    expect(
      filterTransactions(initialTransactions, {
        query: "missing",
        type: "All (CR / DR)",
        fromDate: "",
        toDate: "",
      }),
    ).toEqual([]);
    expect(
      filterTransactions(initialTransactions, {
        query: "",
        type: "CR",
        fromDate: "2026-12-01",
        toDate: "2026-12-05",
      }),
    ).toHaveLength(1);
  });

  it("applies inclusive date bounds and excludes unparseable dates", () => {
    const transactions: Transaction[] = [
      {
        date: "05 Dec 2026",
        reference: "A",
        remarks: "start",
        type: "CR",
        amount: 1,
      },
      {
        date: "06 Dec 2026",
        reference: "B",
        remarks: "after",
        type: "CR",
        amount: 1,
      },
      {
        date: "not a date",
        reference: "C",
        remarks: "invalid",
        type: "DR",
        amount: 1,
      },
      {
        date: "05 Foo 2026",
        reference: "D",
        remarks: "invalid month",
        type: "DR",
        amount: 1,
      },
      {
        date: "31 Feb 2026",
        reference: "E",
        remarks: "invalid day",
        type: "DR",
        amount: 1,
      },
    ];

    expect(
      filterTransactions(transactions, {
        query: "",
        type: "All (CR / DR)",
        fromDate: "2026-12-05",
        toDate: "2026-12-05",
      }).map((transaction) => transaction.remarks),
    ).toEqual(["start"]);
    expect(
      filterTransactions(transactions, {
        query: "",
        type: "All (CR / DR)",
        fromDate: "",
        toDate: "",
      }).map((transaction) => transaction.remarks),
    ).toEqual(["start", "after"]);
  });

  it("parses en-GB 'Sept' and full month names", () => {
    const transactions: Transaction[] = [
      {
        date: "05 Sept 2026",
        reference: "A",
        remarks: "sept",
        type: "CR",
        amount: 1,
      },
      {
        date: "06 September 2026",
        reference: "B",
        remarks: "september",
        type: "CR",
        amount: 1,
      },
      {
        date: "07 Foo 2026",
        reference: "C",
        remarks: "bad month",
        type: "CR",
        amount: 1,
      },
    ];
    expect(
      filterTransactions(transactions, {
        query: "",
        type: "All (CR / DR)",
        fromDate: "2026-09-01",
        toDate: "2026-09-30",
      }).map((transaction) => transaction.remarks),
    ).toEqual(["sept", "september"]);
  });

  it("treats a reversed date range as the same range in order", () => {
    expect(
      filterTransactions(initialTransactions, {
        query: "",
        type: "CR",
        fromDate: "2026-12-05",
        toDate: "2026-12-01",
      }),
    ).toHaveLength(1);
  });
});

describe("validateTransfer", () => {
  const validInput = {
    beneficiaryId: 1,
    amount: "12.50",
    balance: 100,
    otp: "123456",
    otpSent: true,
  };

  it("requires a beneficiary", () => {
    expect(validateTransfer({ ...validInput, beneficiaryId: 0 })).toBe(
      "Choose a beneficiary to continue.",
    );
  });

  it.each(["NaN", "0", "-1", "1.234", ".5", "1e2"])(
    "rejects invalid amount %s",
    (amount) => {
      expect(validateTransfer({ ...validInput, amount })).toBe(
        "Enter a valid amount with up to 2 decimal places.",
      );
    },
  );

  it("rejects amounts above the available balance", () => {
    expect(validateTransfer({ ...validInput, amount: "101" })).toBe(
      "There are not enough available funds for this transfer.",
    );
  });

  it("requires a sent six-digit passcode and leaves code verification to the server", () => {
    expect(validateTransfer({ ...validInput, otpSent: false })).toBe(
      "Send a one-time passcode before confirming the transfer.",
    );
    expect(validateTransfer({ ...validInput, otp: "12345" })).toBe(
      "That passcode is incorrect or expired.",
    );
    expect(validateTransfer({ ...validInput, otp: "000000" })).toBeNull();
  });

  it("accepts a valid transfer draft", () => {
    expect(validateTransfer(validInput)).toBeNull();
  });
});

describe("demo data", () => {
  it("provides a demo account with transactions and beneficiaries", () => {
    expect(initialBalance).toBeGreaterThan(0);
    expect(initialTransactions).toHaveLength(10);
    expect(initialBeneficiaries.length).toBeGreaterThan(0);
  });
});

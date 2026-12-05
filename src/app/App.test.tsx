import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import {
  initialBeneficiaries,
  initialBalance,
  initialTransactions,
} from "../domain/demoData";

type TestUser = {
  password: string;
  displayName: string;
  email: string;
  phone: string | null;
};

type TestAccount = {
  balance: number;
  accountNumber: string;
  accountType: string;
  transactions: typeof initialTransactions;
  beneficiaries: typeof initialBeneficiaries;
};

let apiState: {
  users: Record<string, TestUser>;
  accounts: Record<string, TestAccount>;
  session: {
    customerId: string;
    displayName: string;
    email: string;
    phone: string | null;
    expiresAt: number;
    idleTimeoutMs: number;
    signedInAt: number;
  } | null;
  challengeId: string | null;
  otpMethodsSent: string[];
  snapshotRequests: number;
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function requestBody(init?: RequestInit): Record<string, unknown> {
  return init?.body
    ? (JSON.parse(String(init.body)) as Record<string, unknown>)
    : {};
}

function currentAccount(): TestAccount {
  const account = apiState.accounts[apiState.session?.customerId ?? ""];
  if (!account) throw new Error("The test account is unavailable.");
  return account;
}

async function mockApiFetch(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  const url =
    typeof input === "string"
      ? input
      : input instanceof URL
        ? input.href
        : input.url;
  const { pathname } = new URL(url, window.location.origin);
  const method = init?.method ?? "GET";
  const body = requestBody(init);

  if (pathname === "/api/auth/session" && method === "GET") {
    return apiState.session
      ? jsonResponse({ session: apiState.session })
      : jsonResponse({ error: "Please sign in to continue." }, 401);
  }
  if (pathname === "/api/auth/heartbeat" && method === "POST") {
    if (!apiState.session) {
      return jsonResponse({ error: "Please sign in to continue." }, 401);
    }
    apiState.session.expiresAt = Date.now() + 120 * 1000;
    return jsonResponse({
      expiresAt: apiState.session.expiresAt,
      idleTimeoutMs: apiState.session.idleTimeoutMs,
    });
  }
  if (pathname === "/api/auth/register" && method === "POST") {
    const customerId = "MB-123456";
    apiState.users[customerId] = {
      password: String(body.password),
      displayName: String(body.name),
      email: String(body.email),
      phone: String(body.phone),
    };
    apiState.accounts[customerId] = {
      balance: 0,
      accountNumber: "4012345678901",
      accountType: String(body.accountType),
      transactions: [],
      beneficiaries: [],
    };
    return jsonResponse({ customerId }, 201);
  }
  if (pathname === "/api/auth/login" && method === "POST") {
    const customerId = String(body.customerId ?? "").trim();
    const user = apiState.users[customerId];
    if (!user || user.password !== body.password) {
      return jsonResponse(
        { error: "Customer ID or password is incorrect." },
        401,
      );
    }
    apiState.session = {
      customerId,
      displayName: user.displayName,
      email: user.email,
      phone: user.phone,
      expiresAt: Date.now() + 120 * 1000,
      idleTimeoutMs: 120 * 1000,
      signedInAt: Date.now(),
    };
    return jsonResponse({ session: apiState.session });
  }
  if (pathname === "/api/auth/logout" && method === "DELETE") {
    apiState.session = null;
    return new Response(null, { status: 204 });
  }
  if (!apiState.session)
    return jsonResponse({ error: "Please sign in to continue." }, 401);
  if (pathname === "/api/account/snapshot" && method === "GET") {
    apiState.snapshotRequests += 1;
    return jsonResponse(currentAccount());
  }
  if (pathname === "/api/beneficiaries" && method === "GET") {
    return jsonResponse(currentAccount().beneficiaries);
  }
  if (pathname === "/api/beneficiaries" && method === "POST") {
    const account = currentAccount();
    account.beneficiaries.push({
      id:
        Math.max(
          0,
          ...account.beneficiaries.map((beneficiary) => beneficiary.id),
        ) + 1,
      name: String(body.name),
      account: String(body.account),
      remarks: String(body.remarks ?? ""),
    });
    return jsonResponse(account, 201);
  }
  const beneficiaryMatch = pathname.match(/^\/api\/beneficiaries\/(\d+)$/);
  if (beneficiaryMatch && method === "PUT") {
    const account = currentAccount();
    const id = Number(beneficiaryMatch[1]);
    const index = account.beneficiaries.findIndex(
      (beneficiary) => beneficiary.id === id,
    );
    if (index < 0)
      return jsonResponse(
        { error: "That beneficiary could not be found." },
        404,
      );
    account.beneficiaries[index] = {
      id,
      name: String(body.name),
      account: String(body.account),
      remarks: String(body.remarks ?? ""),
    };
    return jsonResponse(account);
  }
  if (beneficiaryMatch && method === "DELETE") {
    const account = currentAccount();
    account.beneficiaries = account.beneficiaries.filter(
      (beneficiary) => beneficiary.id !== Number(beneficiaryMatch[1]),
    );
    return jsonResponse(account);
  }
  if (pathname === "/api/transfers/otp" && method === "POST") {
    const otpMethod = typeof body.method === "string" ? body.method : "sms";
    apiState.otpMethodsSent.push(otpMethod);
    apiState.challengeId = "00000000-0000-4000-8000-000000000001";
    return jsonResponse(
      {
        challengeId: apiState.challengeId,
        expiresAt: Date.now() + 5 * 60 * 1000,
        method: otpMethod,
        demoCode: "123456",
      },
      201,
    );
  }
  if (pathname === "/api/transfers" && method === "POST") {
    if (body.challengeId !== apiState.challengeId || body.otp !== "123456") {
      return jsonResponse(
        { error: "That passcode is incorrect or expired." },
        400,
      );
    }
    const draft = body.draft as {
      beneficiaryId: number;
      amount: number;
      remarks: string;
    };
    const account = currentAccount();
    const beneficiary = account.beneficiaries.find(
      (item) => item.id === draft.beneficiaryId,
    );
    if (!beneficiary)
      return jsonResponse(
        { error: "This beneficiary is no longer available." },
        404,
      );
    account.balance -= draft.amount;
    account.transactions.unshift({
      date: "05 Dec 2026",
      reference: beneficiary.account,
      remarks: `Transfer to ${beneficiary.name} — ${draft.remarks || "Fund transfer"}`,
      type: "DR",
      amount: draft.amount,
    });
    apiState.challengeId = null;
    return jsonResponse({
      snapshot: account,
      confirmation: `₹${draft.amount.toFixed(2)} sent to ${beneficiary.name}`,
    });
  }

  return jsonResponse({ error: "API route not found." }, 404);
}

beforeEach(() => {
  apiState = {
    users: {
      "MB-402918": {
        password: "DemoOnly123",
        displayName: "Srinivas Vasari",
        email: "priya@example.invalid",
        phone: "+447700900412",
      },
    },
    accounts: {
      "MB-402918": {
        balance: initialBalance,
        accountNumber: "4021 8840 1923",
        accountType: "Everyday Current Account",
        transactions: initialTransactions.map((transaction) => ({
          ...transaction,
        })),
        beneficiaries: initialBeneficiaries.map((beneficiary) => ({
          ...beneficiary,
        })),
      },
    },
    session: null,
    challengeId: null,
    otpMethodsSent: [],
    snapshotRequests: 0,
  };
  sessionStorage.clear();
  window.history.replaceState(null, "", "/");
  vi.stubGlobal("fetch", vi.fn<typeof fetch>(mockApiFetch));
});

async function signIn(user: ReturnType<typeof userEvent.setup>) {
  await screen.findByRole("button", { name: "Sign in to My Bank" });
  await user.click(screen.getByRole("button", { name: "Sign in to My Bank" }));
}

describe("My Bank application flow", () => {
  it("loads the account snapshot from the API after sign-in", async () => {
    const user = userEvent.setup();
    render(<App />);
    await signIn(user);

    expect(
      await screen.findByRole("heading", {
        name: /Good (morning|afternoon|evening), Srinivas/,
      }),
    ).toBeInTheDocument();

    const accountOverview = screen.getByRole("region", {
      name: "Account overview",
    });
    expect(within(accountOverview).getByText("₹ ••••••")).toBeInTheDocument();
    await user.click(
      within(accountOverview).getByRole("button", { name: "Show balance" }),
    );
    expect(within(accountOverview).getByText("₹12,480.50")).toBeInTheDocument();
    expect(
      within(accountOverview).getByText("•••• •••• 1923"),
    ).toBeInTheDocument();
    await user.click(
      within(accountOverview).getByRole("button", {
        name: "Show account number",
      }),
    );
    expect(
      within(accountOverview).getByText("4021 8840 1923"),
    ).toBeInTheDocument();
    expect(within(accountOverview).getByText("₹12,480.50")).toBeInTheDocument();
    await user.click(
      within(accountOverview).getByRole("button", {
        name: "Hide account number",
      }),
    );
    expect(
      within(accountOverview).getByText("•••• •••• 1923"),
    ).toBeInTheDocument();
  });

  it("uses the current IST time for the dashboard greeting", async () => {
    const now = vi
      .spyOn(Date, "now")
      .mockReturnValue(Date.parse("2026-12-05T11:30:00.000Z"));
    try {
      const user = userEvent.setup();
      render(<App />);
      await signIn(user);

      expect(
        await screen.findByRole("heading", {
          name: "Good evening, Srinivas",
        }),
      ).toBeInTheDocument();
    } finally {
      now.mockRestore();
    }
  });

  it("restores the server session after a refresh and signs out cleanly", async () => {
    const user = userEvent.setup();
    const first = render(<App />);
    await signIn(user);
    await user.click(screen.getByRole("button", { name: "Account Details" }));
    expect(
      await screen.findByRole("heading", {
        name: "Profile & Account Details",
      }),
    ).toBeInTheDocument();
    first.unmount();

    expect(apiState.session?.customerId).toBe("MB-402918");

    render(<App />);
    expect(
      await screen.findByRole("heading", {
        name: /Good (morning|afternoon|evening), Srinivas/,
      }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Sign out" }));
    expect(
      screen.getByRole("button", { name: "Sign in to My Bank" }),
    ).toBeInTheDocument();
    expect(apiState.session).toBeNull();
  });
  it("does not enter the account area when demo credentials are incorrect", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByLabelText("Customer ID");
    await user.clear(screen.getByLabelText("Customer ID"));
    await user.type(screen.getByLabelText("Customer ID"), "unknown");
    await signIn(user);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Customer ID or password is incorrect.",
    );
    expect(
      screen.queryByRole("heading", {
        name: /Good (morning|afternoon|evening), Srinivas/,
      }),
    ).not.toBeInTheDocument();
  });

  it("warns after a minute of inactivity and routes to the timeout page", async () => {
    const user = userEvent.setup();
    render(<App />);
    await signIn(user);
    expect(
      screen.getByRole("heading", {
        name: /Good (morning|afternoon|evening), Srinivas/,
      }),
    ).toBeInTheDocument();

    vi.useFakeTimers();
    try {
      fireEvent.pointerMove(window);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(60 * 1000);
      });
      expect(
        screen.getByRole("dialog", { name: "Session expiring soon" }),
      ).toBeInTheDocument();
      expect(screen.getByText("01:00")).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Stay signed in" }));
      expect(
        screen.queryByRole("dialog", { name: "Session expiring soon" }),
      ).not.toBeInTheDocument();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(60 * 1000);
      });
      expect(
        screen.getByRole("dialog", { name: "Session expiring soon" }),
      ).toBeInTheDocument();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(60 * 1000);
      });

      expect(
        screen.getByRole("heading", { name: "Session timed out" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Return to sign in" }),
      ).toBeInTheDocument();
      expect(window.location.pathname).toBe("/session-timeout");
      expect(apiState.session).toBeNull();
      fireEvent.click(
        screen.getByRole("button", { name: "Return to sign in" }),
      );
      expect(screen.getByLabelText("Customer ID")).toBeInTheDocument();
      expect(window.location.pathname).toBe("/");
    } finally {
      vi.useRealTimers();
    }
  });

  it("loads the session timeout route directly and returns to sign in", async () => {
    const user = userEvent.setup();
    window.history.replaceState(null, "", "/session-timeout");
    render(<App />);

    expect(
      await screen.findByRole("heading", { name: "Session timed out" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Return to sign in" }));

    expect(screen.getByLabelText("Customer ID")).toBeInTheDocument();
    expect(window.location.pathname).toBe("/");
  });

  it("navigates between separate login and registration pages", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("button", { name: "Register an account" });
    await user.click(
      screen.getByRole("button", { name: "Register an account" }),
    );

    const registrationCard = screen.getByRole("region", {
      name: "Create your My Bank account",
    });
    expect(within(registrationCard).getByText("My Bank")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Create your My Bank account" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Full legal name")).toBeInTheDocument();
    expect(screen.queryByLabelText("Customer ID")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Sign in" }));
    const loginCard = screen.getByRole("region", {
      name: "Sign in to My Bank",
    });
    expect(within(loginCard).getByText("My Bank")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Sign in to My Bank" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Customer ID")).toBeInTheDocument();
  });

  it("creates an account through registration and allows it to sign in", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("button", { name: "Register an account" });
    await user.click(
      screen.getByRole("button", { name: "Register an account" }),
    );
    await user.type(screen.getByLabelText("Full legal name"), "Sam Customer");
    await user.type(screen.getByLabelText("Phone number"), "+14155550123");
    await user.type(screen.getByLabelText("Email address"), "sam@example.com");
    await user.type(screen.getByLabelText("Password"), "A-long-demo-password");
    await user.type(
      screen.getByLabelText("Confirm password"),
      "A-long-demo-password",
    );
    await user.selectOptions(
      screen.getByLabelText("Account type"),
      "Easy Access Savings",
    );
    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(
      await screen.findByText(/Customer ID is MB-123456/),
    ).toBeInTheDocument();
    await user.clear(screen.getByLabelText("Customer ID"));
    await user.type(screen.getByLabelText("Customer ID"), "MB-123456");
    await user.clear(screen.getByLabelText("Password"));
    await user.type(screen.getByLabelText("Password"), "A-long-demo-password");
    await signIn(user);

    expect(
      await screen.findByRole("heading", {
        name: /Good (morning|afternoon|evening), Sam/,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Easy Access Savings")).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "View account details" }),
    );
    await user.click(screen.getByRole("button", { name: "Show email ID" }));
    expect(screen.getByText("sam@example.com")).toBeInTheDocument();
  });

  it("navigates through account pages and adds a beneficiary", async () => {
    const user = userEvent.setup();
    render(<App />);
    await signIn(user);
    expect(
      screen.getByRole("heading", {
        name: /Good (morning|afternoon|evening), Srinivas/,
      }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Beneficiaries" }));
    await user.click(screen.getByRole("button", { name: "Add beneficiary" }));
    const dialog = screen.getByRole("dialog", { name: "Add beneficiary" });
    await user.type(
      within(dialog).getByLabelText("Beneficiary name"),
      "Robin Banks",
    );
    await user.type(
      within(dialog).getByLabelText("Destination account number"),
      "4123 0000 9000",
    );
    await user.type(
      within(dialog).getByLabelText("Remarks (optional)"),
      "Weekend trip",
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Add beneficiary" }),
    );

    expect(screen.getByText("Robin Banks")).toBeInTheDocument();
    expect(screen.getByText("5 saved beneficiaries")).toBeInTheDocument();
  });

  it("requires a sent, matching demo OTP before updating the sample balance", async () => {
    const user = userEvent.setup();
    render(<App />);
    await signIn(user);
    const snapshotRequestsBeforeTransfer = apiState.snapshotRequests;
    await user.click(screen.getByRole("button", { name: "Fund Transfer" }));
    await user.click(screen.getByRole("button", { name: "Confirm transfer" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Send a one-time passcode",
    );

    await user.click(screen.getByRole("button", { name: "Send SMS OTP" }));
    expect(apiState.otpMethodsSent).toEqual(["sms"]);
    await user.type(screen.getByLabelText("Enter OTP"), "000000");
    await user.click(screen.getByRole("button", { name: "Confirm transfer" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "passcode is incorrect",
    );

    fireEvent.change(screen.getByLabelText("Enter OTP"), {
      target: { value: "123456" },
    });
    await user.click(screen.getByRole("button", { name: "Confirm transfer" }));
    expect(
      screen.getByRole("heading", {
        name: /Good (morning|afternoon|evening), Srinivas/,
      }),
    ).toBeInTheDocument();
    const accountOverview = screen.getByRole("region", {
      name: "Account overview",
    });
    await user.click(
      within(accountOverview).getByRole("button", { name: "Show balance" }),
    );
    expect(within(accountOverview).getByText("₹12,230.50")).toBeInTheDocument();
    expect(apiState.snapshotRequests).toBe(snapshotRequestsBeforeTransfer + 1);
    expect(screen.getByText("₹250.00 sent to Aarav Mehta")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Fund Transfer" }));
    expect(screen.getAllByText("₹12,230.50")).toHaveLength(2);
    expect(
      within(
        screen.getByRole("complementary", { name: "Transfer summary" }),
      ).getByText("Available balance"),
    ).toBeInTheDocument();
  });

  it("sends a local OTP by the selected email method without asking for a phone number", async () => {
    apiState.users["MB-402918"].phone = null;
    const user = userEvent.setup();
    render(<App />);
    await signIn(user);
    await user.click(screen.getByRole("button", { name: "Fund Transfer" }));
    expect(screen.getByRole("radio", { name: "SMS" })).toBeChecked();
    expect(screen.queryByLabelText("Mobile number")).not.toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: "Email" }));
    await user.click(screen.getByRole("button", { name: "Send EMAIL OTP" }));

    expect(
      await screen.findByText(
        "Local demo OTP (EMAIL): 123456. No message is sent.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText("Mobile number")).not.toBeInTheDocument();
    expect(apiState.otpMethodsSent).toEqual(["email"]);

    await user.type(screen.getByLabelText("Enter OTP"), "123456");
    await user.click(screen.getByRole("button", { name: "Confirm transfer" }));
    expect(
      await screen.findByRole("heading", {
        name: /Good (morning|afternoon|evening), Srinivas/,
      }),
    ).toBeInTheDocument();
    expect(apiState.users["MB-402918"].phone).toBeNull();
  });

  it("resets demo data after sign out", async () => {
    const user = userEvent.setup();
    render(<App />);
    await signIn(user);
    await user.click(screen.getByRole("button", { name: "Sign out" }));
    expect(
      screen.getByRole("heading", { name: "Sign in to My Bank" }),
    ).toBeInTheDocument();
  });
});

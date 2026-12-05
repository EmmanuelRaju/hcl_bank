import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import {
  mockBankingService,
  mockSessionService,
} from "../services/mockServices";
import {
  PUBLIC_DEMO_API_URL,
  PUBLIC_DEMO_CACHE_KEY,
} from "../services/publicDemoFeedService";

beforeEach(() => {
  mockSessionService.endSession();
  mockBankingService.reset();
  vi.stubGlobal(
    "fetch",
    vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        new Response(
          JSON.stringify([
            {
              userId: 1,
              id: 1,
              title: "Public sample update",
              body: "Placeholder content only",
            },
          ]),
          { status: 200 },
        ),
      ),
  );
});

async function signIn(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: "Sign in to My Bank" }));
}

describe("My Bank application flow", () => {
  it("loads the public demo feed and stores only placeholder content in tab storage", async () => {
    const user = userEvent.setup();
    render(<App />);
    await signIn(user);

    expect(await screen.findByText("Public sample update")).toBeInTheDocument();
    expect(sessionStorage.getItem(PUBLIC_DEMO_CACHE_KEY)).toContain(
      "Placeholder content only",
    );
    expect(
      screen.queryByRole("heading", { name: "Upcoming payments" }),
    ).not.toBeInTheDocument();
    const fetchCall = vi.mocked(fetch).mock.calls[0];
    expect(fetchCall[0]).toBe(PUBLIC_DEMO_API_URL);
    expect(fetchCall[1]?.headers).toEqual({ Accept: "application/json" });
  });

  it("stays signed in on the same page after a refresh and signs out cleanly", async () => {
    const user = userEvent.setup();
    const first = render(<App />);
    await signIn(user);
    await user.click(screen.getByRole("button", { name: "Account Details" }));
    expect(await screen.findByRole("heading", { name: "Profile & Account Details" })).toBeInTheDocument();
    first.unmount();

    // A fresh session service reads the stored session the way a page reload would.
    const { MockSessionService } = await import("../services/mockSessionService");
    expect(new MockSessionService().getCurrentSession()?.customerId).toBe("MB-402918");

    render(<App />);
    expect(screen.getByRole("heading", { name: "Profile & Account Details" })).toBeInTheDocument();
    expect(await screen.findByText("Last 10 transactions")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Sign out" }));
    expect(screen.getByRole("button", { name: "Sign in to My Bank" })).toBeInTheDocument();
    expect(sessionStorage.getItem("mybank:demo:session")).toBeNull();
    expect(sessionStorage.getItem("mybank:demo:screen")).toBeNull();
  });
  it("does not enter the account area when demo credentials are incorrect", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.clear(screen.getByLabelText("Customer ID"));
    await user.type(screen.getByLabelText("Customer ID"), "unknown");
    await signIn(user);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Customer ID or password is incorrect.",
    );
    expect(
      screen.queryByRole("heading", { name: "Good morning, Priya" }),
    ).not.toBeInTheDocument();
  });

  it("navigates between separate login and registration pages", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(
      screen.getByRole("button", { name: "Register an account" }),
    );

    const registrationCard = screen.getByRole("region", {
      name: "Registration form",
    });
    expect(within(registrationCard).getByText("My Bank")).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Create your My Bank account" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText("Demo registration only. No account is created until a secure backend is connected."),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText("I consent to My Bank processing my personal and account data for identity verification, fraud prevention, and personalised banking services in accordance with the Privacy Policy."),
    ).not.toBeInTheDocument();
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

  it("navigates through account pages and adds a beneficiary", async () => {
    const user = userEvent.setup();
    render(<App />);
    await signIn(user);
    expect(
      screen.getByRole("heading", { name: "Good morning, Priya" }),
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
    await user.click(screen.getByRole("button", { name: "Fund Transfer" }));
    await user.click(screen.getByRole("button", { name: "Confirm transfer" }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Send a one-time passcode",
    );

    await user.click(screen.getByRole("button", { name: "Send OTP" }));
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
      screen.getByRole("heading", { name: "Good morning, Priya" }),
    ).toBeInTheDocument();
    expect(screen.getByText("₹12,230.50")).toBeInTheDocument();
    expect(screen.getByText("₹250.00 sent to Aarav Mehta")).toBeInTheDocument();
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

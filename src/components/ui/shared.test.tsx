import { useState } from "react";
import type { ReactNode } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Button } from "./Button";
import { Card } from "./Card";
import { EmptyState } from "./EmptyState";
import { ErrorBoundary } from "./ErrorBoundary";
import { FormField } from "./FormField";
import { IconButton } from "./IconButton";
import { Modal } from "./Modal";
import { Select } from "./Select";
import { TextInput } from "./TextInput";
import { Toast } from "./Toast";
import { TransactionTable } from "./TransactionTable";
import type { Transaction } from "../../domain/types";

describe("Button", () => {
  it.each(["primary", "outline", "teal", "soft", "danger", "ghost"] as const)(
    "renders the %s variant",
    (variant) => {
      render(<Button variant={variant}>Continue</Button>);
      expect(screen.getByRole("button", { name: "Continue" })).toHaveClass(`button-${variant}`);
    },
  );

  it("supports default options, small size, full width, disabled state, and native type", () => {
    render(<Button size="small" fullWidth disabled type="submit" className="custom">Save</Button>);
    const button = screen.getByRole("button", { name: "Save" });
    expect(button).toHaveClass("button-primary", "button-small", "full-width", "custom");
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("type", "submit");
  });

  it("uses the default variant and size and supports empty custom class names", () => {
    render(<Button className="">Default button</Button>);
    expect(screen.getByRole("button", { name: "Default button" })).toHaveClass("button-primary");
    expect(screen.getByRole("button", { name: "Default button" })).not.toHaveClass("button-small");
    expect(screen.getByRole("button", { name: "Default button" })).toHaveAttribute("type", "button");
  });
});

it("renders without an optional action", () => {
  render(<EmptyState title="No activity" text="Nothing to show." />);
  expect(screen.getByText("Nothing to show.")).toBeInTheDocument();
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});

describe("TextInput, Select, and FormField", () => {
  it("forwards labels and attributes to native input and select elements", () => {
    render(
      <>
        <FormField label="Customer ID" htmlFor="customer-id" hint="Use your ID">
          <TextInput id="customer-id" required placeholder="MB-123" className="customer-control" />
        </FormField>
        <label htmlFor="account-type">Account type</label>
        <Select id="account-type" defaultValue="savings" className="account-select"><option value="savings">Savings</option></Select>
      </>,
    );
    expect(screen.getByLabelText("Customer ID")).toHaveAttribute("placeholder", "MB-123");
    expect(screen.getByLabelText("Customer ID")).toHaveClass("customer-control");
    expect(screen.getByText("Use your ID")).toHaveAttribute("id", "customer-id-description");
    expect(screen.getByLabelText("Account type")).toHaveValue("savings");
    expect(screen.getByLabelText("Account type")).toHaveClass("account-select");
  });

  it("shows field errors instead of hints and permits fields without either", () => {
    const { rerender } = render(
      <FormField label="OTP" htmlFor="otp" hint="Six digits">
        <TextInput id="otp" />
      </FormField>,
    );
    expect(screen.getByText("Six digits")).toBeInTheDocument();

    rerender(
      <FormField label="OTP" htmlFor="otp" hint="Six digits" error="Code is invalid">
        <TextInput id="otp" aria-invalid="true" />
      </FormField>,
    );
    expect(screen.getByText("Code is invalid")).toHaveAttribute("id", "otp-description");
    expect(screen.queryByText("Six digits")).not.toBeInTheDocument();

    rerender(<FormField label="OTP" htmlFor="otp"><TextInput id="otp" /></FormField>);
    expect(screen.queryByText("Six digits")).not.toBeInTheDocument();
  });
});

describe("Card and IconButton", () => {
  it.each(["article", "section", "div", "aside"] as const)("supports the %s container", (as) => {
    const { container } = render(<Card as={as} aria-label="Panel">Content</Card>);
    expect(container.querySelector(as)).toHaveClass("card");
    expect(screen.getByText("Content")).toBeInTheDocument();
  });

  it("uses an article container by default and forwards class names", () => {
    const { container } = render(<Card className="highlight">Default card</Card>);
    expect(container.querySelector("article")).toHaveClass("card", "highlight");
  });

  it("adds an accessible label and native button attributes to icon actions", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<IconButton label="Close panel" className="danger-icon" onClick={onClick}><span aria-hidden="true">x</span></IconButton>);
    await user.click(screen.getByRole("button", { name: "Close panel" }));
    expect(onClick).toHaveBeenCalledOnce();
    expect(screen.getByRole("button")).toHaveAttribute("type", "button");
    expect(screen.getByRole("button")).toHaveClass("danger-icon");
  });
});

describe("EmptyState and Toast", () => {
  it("renders an empty-state action when provided", () => {
    render(<EmptyState title="No activity" text="Nothing to show." action={<Button>Refresh</Button>} />);
    expect(screen.getByText("No activity")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Refresh" })).toBeInTheDocument();
  });

  it("renders status messages through a polite live region", () => {
    render(<Toast message="Saved" />);
    expect(screen.getByRole("status")).toHaveAttribute("aria-live", "polite");
    expect(screen.getByText("Saved")).toBeInTheDocument();
  });
});

describe("TransactionTable", () => {
  const transactions: Transaction[] = [
    { date: "04 Dec 2026", reference: "4021 8840 1923", remarks: "Salary", type: "CR", amount: 100 },
    { date: "03 Dec 2026", reference: "4092 1184 7720", remarks: "Rent", type: "DR", amount: 25 },
  ];

  it("shows an empty state for no transactions", () => {
    render(<TransactionTable transactions={[]} />);
    expect(screen.getByText("No transactions found")).toBeInTheDocument();
  });

  it("renders reference columns and credit/debit indicators in full mode", () => {
    render(<TransactionTable transactions={transactions} />);
    expect(screen.getByRole("columnheader", { name: "Account / Reference" })).toBeInTheDocument();
    expect(screen.getByText("Salary")).toBeInTheDocument();
    expect(screen.getByText("+₹100.00")).toBeInTheDocument();
    expect(screen.getByText("−₹25.00")).toBeInTheDocument();
    expect(screen.getAllByText("CR")[0]).toHaveClass("type-credit");
    expect(screen.getAllByText("DR")[0]).toHaveClass("type-debit");
  });

  it("omits reference columns in compact mode", () => {
    render(<TransactionTable transactions={[transactions[0]]} compact />);
    expect(screen.queryByRole("columnheader", { name: "Account / Reference" })).not.toBeInTheDocument();
    expect(screen.getByText("+₹100.00")).toBeInTheDocument();
  });
});

describe("Modal", () => {
  it("labels the dialog, focuses the first control, and restores focus on close", async () => {
    const user = userEvent.setup();
    function ModalHarness() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>Opener</button>
          {open && <Modal title="Edit recipient" onClose={() => setOpen(false)}><button type="button">Save</button></Modal>}
        </>
      );
    }
    render(<ModalHarness />);
    const opener = screen.getByRole("button", { name: "Opener" });
    await user.click(opener);
    expect(screen.getByRole("dialog", { name: "Edit recipient" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Close dialog" })).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(opener).toHaveFocus();
  });

  it("traps keyboard focus and closes from the accessible close control", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<Modal title="Confirm" onClose={onClose}><button type="button">Continue</button></Modal>);
    const dialog = screen.getByRole("dialog");
    const closeButton = screen.getByRole("button", { name: "Close dialog" });
    closeButton.focus();
    fireEvent.keyDown(document, { key: "Tab" });
    expect(closeButton).toHaveFocus();
    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(screen.getByRole("button", { name: "Continue" })).toHaveFocus();
    fireEvent.keyDown(document, { key: "Tab" });
    expect(closeButton).toHaveFocus();
    await user.click(closeButton);
    expect(onClose).toHaveBeenCalledOnce();
    expect(dialog).toBeInTheDocument();
  });

  it("closes when the backdrop is clicked but not when clicking or dragging out of the dialog", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<Modal title="Confirm" onClose={onClose}><button type="button">Continue</button></Modal>);
    const dialog = screen.getByRole("dialog");
    const backdrop = dialog.parentElement!;

    await user.click(screen.getByRole("button", { name: "Continue" }));
    await user.click(dialog);
    expect(onClose).not.toHaveBeenCalled();

    // Press inside the dialog, release on the backdrop (e.g. selecting text): stays open.
    fireEvent.mouseDown(dialog);
    fireEvent.click(backdrop);
    expect(onClose).not.toHaveBeenCalled();

    await user.click(backdrop);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("does not attempt to restore focus to a non-HTML active element", () => {
    const activeSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    vi.spyOn(document, "activeElement", "get").mockReturnValue(activeSvg);
    const { unmount } = render(<Modal title="Information" onClose={() => undefined}><p>Details</p></Modal>);
    expect(screen.getByRole("dialog", { name: "Information" })).toBeInTheDocument();
    unmount();
  });
});

describe("ErrorBoundary", () => {
  it("renders children without an error", () => {
    render(<ErrorBoundary><p>Feature ready</p></ErrorBoundary>);
    expect(screen.getByText("Feature ready")).toBeInTheDocument();
  });

  it("shows a safe fallback and retries a remounted child", async () => {
    const user = userEvent.setup();
    let shouldFail = true;
    function FlakyFeature() {
      if (shouldFail) {
        throw new Error("Do not display internal error details");
      }
      return <p>Feature recovered</p>;
    }

    vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(<ErrorBoundary><FlakyFeature /></ErrorBoundary>);
    expect(screen.getByRole("alert")).toHaveTextContent("This section couldn't load");
    expect(screen.getByRole("alert")).not.toHaveTextContent("internal error details");
    shouldFail = false;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(screen.getByText("Feature recovered")).toBeInTheDocument();
  });

  it("uses a custom safe fallback heading", () => {
    function FailingFeature(): ReactNode {
      throw new Error("failure");
    }
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(<ErrorBoundary title="Dashboard unavailable"><FailingFeature /></ErrorBoundary>);
    expect(screen.getByRole("heading", { name: "Dashboard unavailable" })).toBeInTheDocument();
  });
});

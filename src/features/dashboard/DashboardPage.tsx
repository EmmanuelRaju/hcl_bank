import { Send, X } from "lucide-react";
import type { Beneficiary, Screen, Transaction } from "../../domain/types";
import { Button } from "../../components/ui/Button";
import { ErrorBoundary } from "../../components/ui/ErrorBoundary";
import { IconButton } from "../../components/ui/IconButton";
import { AccountSummary } from "./AccountSummary";
import { BeneficiarySummary } from "./BeneficiarySummary";
import { RecentActivity } from "./RecentActivity";
import { formatSignedInAt } from "../../domain/format";

type DashboardPageProps = {
  displayName: string;
  greeting: string;
  signedInAt: number | null;
  accountNumber: string;
  accountType: string;
  balance: number;
  transactions: Transaction[];
  beneficiaries: Beneficiary[];
  lastTransfer: string;
  onDismissTransfer: () => void;
  onNavigate: (screen: Screen) => void;
  onNotify: (message: string) => void;
};

export function DashboardPage({
  displayName,
  greeting,
  signedInAt,
  accountNumber,
  accountType,
  balance,
  transactions,
  beneficiaries,
  lastTransfer,
  onDismissTransfer,
  onNavigate,
}: DashboardPageProps) {
  const firstName = displayName.trim().split(/\s+/)[0] || "Customer";
  return (
    <>
      <div className="page-heading dashboard-heading">
        <div>
          <h1>
            {greeting}, {firstName}
          </h1>
          <p>
            {signedInAt === null
              ? "Last sign-in time unavailable."
              : `Last signed in on ${formatSignedInAt(signedInAt)}`}
          </p>
        </div>
        <Button onClick={() => onNavigate("transfer")}>
          <Send size={14} aria-hidden="true" /> Transfer funds
        </Button>
      </div>
      {lastTransfer && (
        <div className="success-banner" role="status">
          <span aria-hidden="true">✓</span>
          <span>
            <strong>Transfer successful.</strong> {lastTransfer}
          </span>
          <IconButton
            label="Dismiss transfer notice"
            onClick={onDismissTransfer}
          >
            <X size={16} />
          </IconButton>
        </div>
      )}
      <section className="account-overview" aria-label="Account overview">
        <ErrorBoundary title="Account summary unavailable">
          <AccountSummary
            balance={balance}
            accountNumber={accountNumber}
            accountType={accountType}
            displayName={displayName}
            onNavigate={onNavigate}
          />
        </ErrorBoundary>
      </section>
      <ErrorBoundary title="Recent activity unavailable">
        <RecentActivity transactions={transactions} onNavigate={onNavigate} />
      </ErrorBoundary>
      <ErrorBoundary title="Beneficiary summary unavailable">
        <BeneficiarySummary
          beneficiaries={beneficiaries}
          onNavigate={onNavigate}
        />
      </ErrorBoundary>
    </>
  );
}

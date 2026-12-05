import {
  Send,
  X,
} from "lucide-react";
import type { Beneficiary, Screen, Transaction } from "../../domain/types";
import { Button } from "../../components/ui/Button";
import { ErrorBoundary } from "../../components/ui/ErrorBoundary";
import { IconButton } from "../../components/ui/IconButton";
import {AccountSummary} from "./AccountSummary";
import {BeneficiarySummary} from "./BeneficiarySummary";
import {RecentActivity} from "./RecentActivity";

type DashboardPageProps = {
  balance: number;
  transactions: Transaction[];
  beneficiaries: Beneficiary[];
  lastTransfer: string;
  onDismissTransfer: () => void;
  onNavigate: (screen: Screen) => void;
  onNotify: (message: string) => void;
};

export function DashboardPage({
  balance,
  transactions,
  beneficiaries,
  lastTransfer,
  onDismissTransfer,
  onNavigate,
}: DashboardPageProps) {
  return (
    <>
      <div className="page-heading dashboard-heading">
        <div>
          <h1>Good morning, Priya</h1>
          <p>Last signed in on 04 Dec 2026, 08:42 GMT</p>
        </div>
        <Button onClick={() => onNavigate("transfer")}><Send size={14} aria-hidden="true" /> Transfer funds</Button>
      </div>
      {lastTransfer && (
        <div className="success-banner" role="status">
          <span aria-hidden="true">✓</span>
          <span><strong>Transfer successful.</strong> {lastTransfer}</span>
          <IconButton label="Dismiss transfer notice" onClick={onDismissTransfer}><X size={16} /></IconButton>
        </div>
      )}
      <section className="account-overview" aria-label="Account overview">
        <ErrorBoundary title="Account summary unavailable">
          <AccountSummary balance={balance} onNavigate={onNavigate} />
        </ErrorBoundary>
      </section>
      <ErrorBoundary title="Recent activity unavailable">
        <RecentActivity transactions={transactions} onNavigate={onNavigate} />
      </ErrorBoundary>
      <ErrorBoundary title="Beneficiary summary unavailable">
        <BeneficiarySummary beneficiaries={beneficiaries} onNavigate={onNavigate} />
      </ErrorBoundary>
    </>
  );
}





import {
  ArrowRight,
  CreditCard,
  Eye,
  EyeOff,
  Send,
  Wallet,
  X,
} from "lucide-react";
import { useState } from "react";
import type { Beneficiary, Screen, Transaction } from "../../domain/types";
import { formatMoney } from "../../domain/format";
import { Avatar } from "../../components/layout/Avatar";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { ErrorBoundary } from "../../components/ui/ErrorBoundary";
import { IconButton } from "../../components/ui/IconButton";
import { TransactionTable } from "../../components/ui/TransactionTable";
import { PublicDemoFeed } from "./PublicDemoFeed";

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
  onNotify,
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
      <ErrorBoundary title="Personalized products unavailable">
        <ProductRecommendations balance={balance} onNotify={onNotify} />
      </ErrorBoundary>
      <ErrorBoundary title="Public demo feed unavailable">
        <PublicDemoFeed />
      </ErrorBoundary>
      <ErrorBoundary title="Recent activity unavailable">
        <RecentActivity transactions={transactions} onNavigate={onNavigate} />
      </ErrorBoundary>
      <ErrorBoundary title="Beneficiary summary unavailable">
        <BeneficiarySummary beneficiaries={beneficiaries} onNavigate={onNavigate} />
      </ErrorBoundary>
    </>
  );
}

function AccountSummary({ balance, onNavigate }: { balance: number; onNavigate: (screen: Screen) => void }) {
  const [showBalance, setShowBalance] = useState(true);

  return (
    <Card className="account-summary-card">
      <div className="account-summary-heading">
        <div className="account-summary-brand">
          <span className="account-summary-icon"><Wallet size={22} aria-hidden="true" /></span>
          <div>
            <span className="account-summary-label">My Bank · Account overview</span>
            <h2>Everyday Current Account</h2>
          </div>
        </div>
        <span className="account-status">Active</span>
      </div>

      <div className="account-summary-main">
        <div>
          <span className="account-balance-label">Available balance</span>
          <div className="account-balance-value">
            <strong>{showBalance ? formatMoney(balance) : "₹ ••••••"}</strong>
            <IconButton
              className="balance-visibility"
              label={showBalance ? "Hide balance" : "Show balance"}
              onClick={() => setShowBalance((visible) => !visible)}
            >
              {showBalance ? <Eye size={19} /> : <EyeOff size={19} />}
            </IconButton>
          </div>
        </div>
        <Button className="account-details-action" onClick={() => onNavigate("account")}>
          View account details <ArrowRight size={15} aria-hidden="true" />
        </Button>
      </div>

      <div className="account-summary-meta">
        <div><span>Account holder</span><strong>Priya Nair</strong></div>
        <div><span>Account number</span><strong>•••• •••• 1923</strong></div>
        <div><span>Currency</span><strong>INR · Indian Rupee</strong></div>
      </div>
    </Card>
  );
}

function ProductRecommendations({ balance, onNotify }: { balance: number; onNotify: (message: string) => void }) {
  return (
    <section className="products-section">
      <div className="section-heading">
        <div><h2>Tailored for your goals</h2><p>Personalized products selected for your profile</p></div>
        <Button variant="ghost" className="text-link desktop-link" onClick={() => onNotify("Personalized offers are a demo preview.")}>
          Explore all <ArrowRight size={14} aria-hidden="true" />
        </Button>
      </div>
      <div className="product-grid">
        <Card className="product-card">
          <Wallet className="product-icon" size={19} aria-hidden="true" />
          <h3>Fixed Saver 4.65% AER</h3>
          <span className="product-caption">12-month guaranteed return</span>
          <p>Grow your {formatMoney(balance)} balance faster with zero monthly fees and instant setup from your current account.</p>
          <Button size="small" onClick={() => onNotify("Fixed Saver eligibility preview.")}>Explore Fixed Saver</Button>
        </Card>
        <Card className="product-card">
          <CreditCard className="product-icon" size={19} aria-hidden="true" />
          <h3>Everyday Cashback Card</h3>
          <span className="product-caption">Pre-approved · 1.5% on groceries & travel</span>
          <p>Earn automatic cashback on everyday spending with no foreign transaction fees abroad.</p>
          <Button variant="outline" size="small" onClick={() => onNotify("Card eligibility preview.")}>View eligibility</Button>
        </Card>
      </div>
    </section>
  );
}

function RecentActivity({ transactions, onNavigate }: { transactions: Transaction[]; onNavigate: (screen: Screen) => void }) {
  return (
    <section className="activity-section">
      <div className="section-heading">
        <div><h2>Recent activity</h2><p>Your latest account transactions</p></div>
        <Button variant="ghost" className="text-link" onClick={() => onNavigate("account")}>
          See last 10 transactions <ArrowRight size={14} aria-hidden="true" />
        </Button>
      </div>
      <TransactionTable transactions={transactions.slice(0, 4)} compact />
    </section>
  );
}

function BeneficiarySummary({ beneficiaries, onNavigate }: { beneficiaries: Beneficiary[]; onNavigate: (screen: Screen) => void }) {
  return (
    <section className="beneficiary-summary">
      <div className="section-heading">
        <div><h2>Saved beneficiaries</h2><p>Recipients available for internal transfers</p></div>
        <Button variant="outline" size="small" onClick={() => onNavigate("beneficiaries")}>Manage beneficiaries</Button>
      </div>
      <div className="beneficiary-summary-list">
        {beneficiaries.slice(0, 3).map((beneficiary) => (
          <Card key={beneficiary.id} className="beneficiary-summary-card">
            <Avatar initials={beneficiary.name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase()} />
            <div><strong>{beneficiary.name}</strong><span className="mono">•••• {beneficiary.account.slice(-4)}</span></div>
          </Card>
        ))}
        {beneficiaries.length === 0 && <p className="muted-cell">No saved beneficiaries.</p>}
      </div>
    </section>
  );
}

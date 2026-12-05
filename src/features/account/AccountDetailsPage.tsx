import { Eye, EyeOff, Search, Send, ShieldCheck } from "lucide-react";
import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { Screen, Transaction } from "../../domain/types";
import { filterTransactions, formatMoney } from "../../domain/format";
import { Avatar } from "../../components/layout/Avatar";
import { Button } from "../../components/ui/Button";
import { IconButton } from "../../components/ui/IconButton";
import { Card } from "../../components/ui/Card";
import { Select } from "../../components/ui/Select";
import { TextInput } from "../../components/ui/TextInput";
import { TransactionTable } from "../../components/ui/TransactionTable";

type AccountDetailsPageProps = {
  balance: number;
  transactions: Transaction[];
  onNavigate: (screen: Screen) => void;
};

function Detail({ label, value, mono = false }: { label: string; value: ReactNode; mono?: boolean }) {
  return (
    <div className="detail-item">
      <span>{label}</span>
      <strong className={mono ? "mono" : ""}>{value}</strong>
    </div>
  );
}

export function AccountDetailsPage({ balance, transactions, onNavigate }: AccountDetailsPageProps) {
  const [showAccountNumber, setShowAccountNumber] = useState(false);
  const [query, setQuery] = useState("");
  const [type, setType] = useState("All (CR / DR)");
  const [fromDate, setFromDate] = useState("2026-11-18");
  const [toDate, setToDate] = useState("2026-12-05");
  const filteredTransactions = useMemo(
    () => filterTransactions(transactions, { query, type, fromDate, toDate }),
    [transactions, query, type, fromDate, toDate],
  );

  return (
    <>
      <div className="page-heading">
        <div><h1>Profile &amp; Account Details</h1><p>Your personal profile, account metadata, and last 10 transactions</p></div>
        <div className="heading-actions">
          <Button variant="outline" onClick={() => onNavigate("beneficiaries")}>View beneficiaries</Button>
          <Button onClick={() => onNavigate("transfer")}><Send size={14} aria-hidden="true" /> Fund transfer</Button>
        </div>
      </div>
      <Card as="section" className="account-details-card" aria-label="Customer and account details">
        <div className="account-identity">
          <Avatar initials="PN" large />
          <div><h2>Priya Nair</h2><p>Customer ID: MB-402918 · Verified KYC</p></div>
          <div className="detail-balance"><span>Available balance</span><strong>{formatMoney(balance)}</strong></div>
        </div>
        <div className="account-meta">
          <Detail label="Account number" mono value={<span className="account-number-row">{showAccountNumber ? "4021 8840 1923" : "•••• •••• 1923"}<IconButton label={showAccountNumber ? "Hide account number" : "Show account number"} aria-pressed={showAccountNumber} onClick={() => setShowAccountNumber((shown) => !shown)}>{showAccountNumber ? <EyeOff size={14} aria-hidden="true" /> : <Eye size={14} aria-hidden="true" />}</IconButton></span>} />
          <Detail label="Account type" value="Everyday Current Account" />
          <Detail label="Account creation date" value="14 Mar 2021" />
          <Detail label="Email ID" value="priya.nair@mybank.co.uk" />
          <Detail label="Phone number" value="+44 7700 900412" />
          <Detail label="Data consent status" value={<span className="consent-status"><ShieldCheck size={13} aria-hidden="true" /> GDPR consent active</span>} />
        </div>
      </Card>
      <section className="activity-section account-transactions" aria-labelledby="transaction-heading">
        <div className="section-heading filter-heading">
          <div><h2 id="transaction-heading">Last 10 transactions</h2><p>Filter your statement by date range or transaction type</p></div>
          <div className="filters">
            <label htmlFor="from-date">From date<input id="from-date" type="date" value={fromDate} onChange={(event) => setFromDate(event.target.value)} /></label>
            <label htmlFor="to-date">To date<input id="to-date" type="date" value={toDate} onChange={(event) => setToDate(event.target.value)} /></label>
            <label htmlFor="transaction-type">Type
              <Select id="transaction-type" value={type} onChange={(event) => setType(event.target.value)}>
                <option>All (CR / DR)</option><option value="CR">Credit</option><option value="DR">Debit</option>
              </Select>
            </label>
          </div>
        </div>
        <label className="search-field transaction-search" htmlFor="transaction-search">
          <span className="sr-only">Search transactions</span>
          <TextInput id="transaction-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search transactions..." />
          <Search size={15} aria-hidden="true" />
        </label>
        <TransactionTable transactions={filteredTransactions} />
      </section>
    </>
  );
}

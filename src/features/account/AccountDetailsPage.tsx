import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  RotateCcw,
  Search,
  Send,
} from "lucide-react";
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
  accountNumber: string;
  accountType: string;
  customerId: string;
  displayName: string;
  email: string;
  phone: string | null;
  transactions: Transaction[];
  onNavigate: (screen: Screen) => void;
};

function Detail({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: ReactNode;
  mono?: boolean;
}) {
  return (
    <div className="detail-item">
      <span>{label}</span>
      <strong className={mono ? "mono" : ""}>{value}</strong>
    </div>
  );
}

const PAGE_SIZE = 5;
const ALL_TYPES = "All (CR / DR)";

function MaskedValue({
  label,
  masked,
  revealed,
}: {
  label: string;
  masked: string;
  revealed: string;
}) {
  const [shown, setShown] = useState(false);
  return (
    <span className="account-number-row">
      {shown ? revealed : masked}
      <IconButton
        label={`${shown ? "Hide" : "Show"} ${label}`}
        aria-pressed={shown}
        onClick={() => setShown((value) => !value)}
      >
        {shown ? (
          <EyeOff size={14} aria-hidden="true" />
        ) : (
          <Eye size={14} aria-hidden="true" />
        )}
      </IconButton>
    </span>
  );
}
export function AccountDetailsPage({
  balance,
  accountNumber,
  accountType,
  customerId,
  displayName,
  email,
  phone,
  transactions,
  onNavigate,
}: AccountDetailsPageProps) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [type, setType] = useState(ALL_TYPES);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const filteredTransactions = useMemo(
    () => filterTransactions(transactions, { query, type, fromDate, toDate }),
    [transactions, query, type, fromDate, toDate],
  );
  const totalPages = Math.max(
    1,
    Math.ceil(filteredTransactions.length / PAGE_SIZE),
  );
  const currentPage = Math.min(page, totalPages);
  const firstIndex = (currentPage - 1) * PAGE_SIZE;
  const pageTransactions = filteredTransactions.slice(
    firstIndex,
    firstIndex + PAGE_SIZE,
  );
  const changeFilter = (update: () => void) => {
    update();
    setPage(1);
  };
  const hasActiveFilters =
    query !== "" || type !== ALL_TYPES || fromDate !== "" || toDate !== "";
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join("")
    .toUpperCase();
  const accountLastFour = accountNumber.replace(/\D/g, "").slice(-4);
  const maskedEmail = email
    ? `${email[0]}••••••@${email.split("@")[1]}`
    : "Not provided";
  const maskedPhone = phone ? `••••••${phone.slice(-4)}` : "Not provided";
  const clearFilters = () => {
    setQuery("");
    setType(ALL_TYPES);
    setFromDate("");
    setToDate("");
    setPage(1);
  };

  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Profile &amp; Account Details</h1>
          <p>
            Your personal profile, account metadata, and last 10 transactions
          </p>
        </div>
        <div className="heading-actions">
          <Button variant="outline" onClick={() => onNavigate("beneficiaries")}>
            View beneficiaries
          </Button>
          <Button onClick={() => onNavigate("transfer")}>
            <Send size={14} aria-hidden="true" /> Fund transfer
          </Button>
        </div>
      </div>
      <Card
        as="section"
        className="account-details-card"
        aria-label="Customer and account details"
      >
        <div className="account-identity">
          <Avatar initials={initials} large />
          <div>
            <h2>{displayName}</h2>
            <p>
              Customer ID: {customerId} ·{" "}
              <span className="kyc-badge">Demo profile</span>
            </p>
          </div>
          <div className="detail-balance">
            <span>Available balance</span>
            <strong>{formatMoney(balance)}</strong>
          </div>
        </div>
        <div className="account-meta">
          <Detail
            label="Account number"
            mono
            value={
              <MaskedValue
                label="account number"
                masked={`•••• •••• ${accountLastFour}`}
                revealed={accountNumber}
              />
            }
          />
          <Detail label="Account type" value={accountType} />
          <Detail
            label="Email ID"
            value={
              <MaskedValue
                label="email ID"
                masked={maskedEmail}
                revealed={email || "Not provided"}
              />
            }
          />
          <Detail
            label="Phone number"
            value={
              <MaskedValue
                label="phone number"
                masked={maskedPhone}
                revealed={phone ?? "Not provided"}
              />
            }
          />
          {/* <Detail label="Data consent status" value={<span className="consent-status"><ShieldCheck size={13} aria-hidden="true" /> GDPR consent active</span>} /> */}
        </div>
      </Card>
      <section
        className="activity-section account-transactions"
        aria-labelledby="transaction-heading"
      >
        <div className="section-heading filter-heading">
          <div>
            <h2 id="transaction-heading">Last 10 transactions</h2>
            <p>Filter your statement by date range or transaction type</p>
          </div>
          <div className="filters">
            <label htmlFor="from-date">
              From date
              <input
                id="from-date"
                type="date"
                value={fromDate}
                onChange={(event) =>
                  changeFilter(() => setFromDate(event.target.value))
                }
              />
            </label>
            <label htmlFor="to-date">
              To date
              <input
                id="to-date"
                type="date"
                value={toDate}
                onChange={(event) =>
                  changeFilter(() => setToDate(event.target.value))
                }
              />
            </label>
            <label htmlFor="transaction-type">
              Type
              <Select
                id="transaction-type"
                value={type}
                onChange={(event) =>
                  changeFilter(() => setType(event.target.value))
                }
              >
                <option>{ALL_TYPES}</option>
                <option value="CR">Credit</option>
                <option value="DR">Debit</option>
              </Select>
            </label>
            <Button
              variant="outline"
              size="small"
              onClick={clearFilters}
              disabled={!hasActiveFilters}
            >
              <RotateCcw size={13} aria-hidden="true" /> Clear filters
            </Button>
          </div>
        </div>
        <label
          className="search-field transaction-search"
          htmlFor="transaction-search"
        >
          <span className="sr-only">Search transactions</span>
          <TextInput
            id="transaction-search"
            value={query}
            onChange={(event) =>
              changeFilter(() => setQuery(event.target.value))
            }
            placeholder="Search transactions..."
          />
          <Search size={15} aria-hidden="true" />
        </label>
        <TransactionTable transactions={pageTransactions} />
        {filteredTransactions.length > PAGE_SIZE && (
          <nav className="pagination" aria-label="Transaction pages">
            <span aria-live="polite">
              Showing {firstIndex + 1}–{firstIndex + pageTransactions.length} of{" "}
              {filteredTransactions.length}
            </span>
            <div className="pagination-controls">
              <Button
                variant="outline"
                size="small"
                disabled={currentPage === 1}
                onClick={() => setPage(currentPage - 1)}
              >
                <ChevronLeft size={14} aria-hidden="true" /> Previous
              </Button>
              <span>
                Page {currentPage} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="small"
                disabled={currentPage === totalPages}
                onClick={() => setPage(currentPage + 1)}
              >
                Next <ChevronRight size={14} aria-hidden="true" />
              </Button>
            </div>
          </nav>
        )}
      </section>
    </>
  );
}

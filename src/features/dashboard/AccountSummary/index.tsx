import { ArrowRight, Eye, EyeOff, Wallet } from "lucide-react";
import { useState } from "react";
import type { Screen } from "../../../domain/types";
import { formatMoney } from "../../../domain/format";
import { Button } from "../../../components/ui/Button";
import { Card } from "../../../components/ui/Card";
import { IconButton } from "../../../components/ui/IconButton";

export function AccountSummary({
  balance,
  accountNumber,
  accountType,
  displayName,
  onNavigate,
}: {
  balance: number;
  accountNumber: string;
  accountType: string;
  displayName: string;
  onNavigate: (screen: Screen) => void;
}) {
  const [showBalance, setShowBalance] = useState(false);
  const [showAccountNumber, setShowAccountNumber] = useState(false);

  return (
    <Card className="account-summary-card">
      <div className="account-summary-heading">
        <div className="account-summary-brand">
          <span className="account-summary-icon">
            <Wallet size={22} aria-hidden="true" />
          </span>
          <div>
            <span className="account-summary-label">
              My Bank · Account overview
            </span>
            <h2>{accountType}</h2>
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
        <Button
          className="account-details-action"
          onClick={() => onNavigate("account")}
        >
          View account details <ArrowRight size={15} aria-hidden="true" />
        </Button>
      </div>

      <div className="account-summary-meta">
        <div>
          <span>Account holder</span>
          <strong>{displayName}</strong>
        </div>
        <div>
          <span>Account number</span>
          <div className="account-number-value">
            <strong>
              {showAccountNumber
                ? accountNumber
                : `•••• •••• ${accountNumber.replace(/\D/g, "").slice(-4)}`}
            </strong>
            <IconButton
              className="account-number-visibility"
              label={
                showAccountNumber
                  ? "Hide account number"
                  : "Show account number"
              }
              onClick={() => setShowAccountNumber((visible) => !visible)}
            >
              {showAccountNumber ? <Eye size={16} /> : <EyeOff size={16} />}
            </IconButton>
          </div>
        </div>
        <div>
          <span>Currency</span>
          <strong>INR · Indian Rupee</strong>
        </div>
      </div>
    </Card>
  );
}

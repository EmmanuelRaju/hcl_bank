import {
  ChevronDown,
  LockKeyhole,
  Mail,
  Send,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { useState } from "react";
import type { SubmitEvent } from "react";
import type { Beneficiary, TransferDraft } from "../../domain/types";
import type { ApiOtpChallenge } from "../../services/httpApi";
import type { OtpMethod } from "../../services/types";
import { formatMoney } from "../../domain/format";
import { validateTransfer } from "../../domain/transfer";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { FormField } from "../../components/ui/FormField";
import { Select } from "../../components/ui/Select";
import { TextInput } from "../../components/ui/TextInput";

type TransferPageProps = {
  balance: number;
  accountNumber: string;
  accountType: string;
  beneficiaries: Beneficiary[];
  selectedBeneficiary: number;
  onSelectBeneficiary: (id: number) => void;
  onComplete: (
    draft: TransferDraft,
    challengeId: string,
    otp: string,
  ) => Promise<void>;
  onRequestOtp: (method: OtpMethod) => Promise<ApiOtpChallenge>;
  onNotify: (message: string) => void;
  onCancel: () => void;
  onManageBeneficiaries: () => void;
};

export function TransferPage({
  balance,
  accountNumber,
  accountType,
  beneficiaries,
  selectedBeneficiary,
  onSelectBeneficiary,
  onComplete,
  onRequestOtp,
  onNotify,
  onCancel,
  onManageBeneficiaries,
}: TransferPageProps) {
  const [amount, setAmount] = useState("250.00");
  const [remarks, setRemarks] = useState("January utilities & shared expenses");
  const [otpMethod, setOtpMethod] = useState<OtpMethod>("sms");
  const [otp, setOtp] = useState("");
  const [challenge, setChallenge] = useState<ApiOtpChallenge | null>(null);
  const [error, setError] = useState("");
  const [isRequestingOtp, setIsRequestingOtp] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const otpSent = challenge !== null;
  const recipient = beneficiaries.find(
    (beneficiary) => beneficiary.id === selectedBeneficiary,
  );

  const requestOtp = async () => {
    setIsRequestingOtp(true);
    setChallenge(null);
    setOtp("");
    setError("");
    try {
      const requestedChallenge = await onRequestOtp(otpMethod);
      setChallenge(requestedChallenge);
      onNotify(
        requestedChallenge.demoCode
          ? `Local demo OTP for ${otpMethod} is ready.`
          : `Verification code sent by ${otpMethod}.`,
      );
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "The passcode could not be sent.",
      );
    } finally {
      setIsRequestingOtp(false);
    }
  };

  const submitTransfer = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validationError = validateTransfer({
      beneficiaryId: selectedBeneficiary,
      amount,
      balance,
      otp,
      otpSent,
    });
    if (validationError) {
      setError(validationError);
      return;
    }
    if (!recipient || challenge === null) {
      setError("This beneficiary is no longer available.");
      return;
    }
    setError("");
    setIsSubmitting(true);
    try {
      await onComplete(
        {
          beneficiaryId: recipient.id,
          amount: Number(amount),
          remarks: remarks.trim(),
        },
        challenge.challengeId,
        otp,
      );
      setOtp("");
      setChallenge(null);
    } catch (transferError) {
      setError(
        transferError instanceof Error
          ? transferError.message
          : "The transfer could not be completed.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Fund Transfer</h1>
          <p>
            Send funds to a saved My Bank beneficiary with one-time passcode
            confirmation
          </p>
        </div>
        <Button
          variant="ghost"
          className="text-link"
          onClick={onManageBeneficiaries}
        >
          Manage beneficiaries
        </Button>
      </div>
      <div className="transfer-grid">
        <form
          className="card transfer-form"
          onSubmit={submitTransfer}
          noValidate
        >
          <div className="field-label">From account</div>
          <div className="from-account">
            <div>
              <strong>{accountType}</strong>
              <span>
                •••• •••• {accountNumber.replace(/\D/g, "").slice(-4)}
              </span>
            </div>
            <strong>{formatMoney(balance)}</strong>
          </div>
          <FormField
            label="Transfer fund to (Beneficiary)"
            htmlFor="transfer-beneficiary"
          >
            <div className="select-wrap">
              <Select
                id="transfer-beneficiary"
                value={selectedBeneficiary}
                onChange={(event) =>
                  onSelectBeneficiary(Number(event.target.value))
                }
              >
                <option value={0}>Select beneficiary</option>
                {beneficiaries.map((beneficiary) => (
                  <option key={beneficiary.id} value={beneficiary.id}>
                    {beneficiary.name} — {beneficiary.account}
                  </option>
                ))}
              </Select>
              <ChevronDown size={16} aria-hidden="true" />
            </div>
          </FormField>
          <FormField
            label="Amount (INR)"
            htmlFor="transfer-amount"
            hint="Available daily transfer limit: ₹10,000.00"
          >
            <div className="amount-input">
              <span aria-hidden="true">₹</span>
              <TextInput
                id="transfer-amount"
                type="number"
                min="0.01"
                step="0.01"
                inputMode="decimal"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
              />
            </div>
          </FormField>
          <FormField label="Comments / Remarks" htmlFor="transfer-remarks">
            <TextInput
              id="transfer-remarks"
              maxLength={100}
              value={remarks}
              onChange={(event) => setRemarks(event.target.value)}
            />
          </FormField>
          <section className="otp-panel" aria-labelledby="otp-heading">
            <div className="otp-heading">
              <div>
                <h2 id="otp-heading">One-time passcode (OTP)</h2>
                <p>
                  {challenge?.demoCode
                    ? `Local demo OTP (${otpMethod.toUpperCase()}): ${challenge.demoCode}. No message is sent.`
                    : "Choose SMS or Email. Local demo mode displays the code without sending a message."}
                </p>
              </div>
              <Button
                variant="teal"
                size="small"
                onClick={requestOtp}
                disabled={isRequestingOtp}
              >
                {isRequestingOtp ? (
                  "Sending..."
                ) : (
                  <>
                    {otpMethod === "sms" ? (
                      <Smartphone size={14} aria-hidden="true" />
                    ) : (
                      <Mail size={14} aria-hidden="true" />
                    )}{" "}
                    {otpSent
                      ? `Resend ${otpMethod.toUpperCase()} OTP`
                      : `Send ${otpMethod.toUpperCase()} OTP`}
                  </>
                )}
              </Button>
            </div>
            <fieldset
              className="otp-method-options"
              disabled={isRequestingOtp || isSubmitting}
            >
              <legend className="field-label">Send code via</legend>
              <label className="otp-method-choice">
                <input
                  type="radio"
                  name="otp-method"
                  value="sms"
                  checked={otpMethod === "sms"}
                  onChange={() => {
                    setOtpMethod("sms");
                    setChallenge(null);
                    setOtp("");
                  }}
                />
                <Smartphone size={14} aria-hidden="true" />
                SMS
              </label>
              <label className="otp-method-choice">
                <input
                  type="radio"
                  name="otp-method"
                  value="email"
                  checked={otpMethod === "email"}
                  onChange={() => {
                    setOtpMethod("email");
                    setChallenge(null);
                    setOtp("");
                  }}
                />
                <Mail size={14} aria-hidden="true" />
                Email
              </label>
            </fieldset>
            <p className="otp-delivery-info">
              {challenge?.demoCode
                ? "No SMS or email is sent in local demo mode."
                : `The selected method is ${otpMethod.toUpperCase()}.`}
            </p>
            <FormField label="Enter OTP" htmlFor="transfer-otp">
              <TextInput
                id="transfer-otp"
                className="otp-input"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                pattern="[0-9]{6}"
                placeholder="6-digit OTP"
                value={otp}
                onChange={(event) =>
                  setOtp(event.target.value.replace(/\D/g, ""))
                }
                disabled={!otpSent}
              />
            </FormField>
          </section>
          {error && (
            <p className="inline-error" role="alert">
              {error}
            </p>
          )}
          <div className="form-actions">
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                "Submitting..."
              ) : (
                <>
                  <Send size={14} aria-hidden="true" /> Confirm transfer
                </>
              )}
            </Button>
            <Button variant="outline" onClick={onCancel}>
              Cancel
            </Button>
          </div>
        </form>
        <Card
          as="aside"
          className="transfer-summary"
          aria-label="Transfer summary"
        >
          <h2>Transfer summary</h2>
          <p>Review details before confirming</p>
          <div className="summary-rule" />
          <SummaryLine
            label="Recipient"
            value={recipient?.name ?? "Select a beneficiary"}
          />
          <SummaryLine label="Account" value={recipient?.account ?? "—"} />
          <SummaryLine
            label="Transfer amount"
            value={formatMoney(Number(amount) || 0)}
          />
          <SummaryLine label="Transfer fee" value="₹0.00 (Internal)" />
          <div className="summary-balance">
            <span>Remaining balance</span>
            <strong>
              {formatMoney(Math.max(0, balance - (Number(amount) || 0)))}
            </strong>
          </div>
          <div className="secure-note">
            <ShieldCheck size={15} aria-hidden="true" />
            <span>
              Internal My Bank transfers arrive immediately once your OTP is
              verified.
            </span>
          </div>
          <div className="summary-demo">
            <LockKeyhole size={13} aria-hidden="true" /> Demo transfer only · No
            real funds move
          </div>
        </Card>
      </div>
    </>
  );
}

function SummaryLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="summary-line">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

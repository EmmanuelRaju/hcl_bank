import { useState } from "react";
import type { SubmitEvent } from "react";
import { Mail } from "lucide-react";
import { AuthLayout } from "./AuthLayout";
import { Brand } from "../../components/layout/Brand";
import { Button } from "../../components/ui/Button";
import { FormField } from "../../components/ui/FormField";
import { Select } from "../../components/ui/Select";
import { TextInput } from "../../components/ui/TextInput";

const emailFormat = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type RegisterPageProps = {
  onShowLogin: () => void;
  onNotify: (message: string) => void;
};

export function RegisterPage({ onShowLogin, onNotify }: RegisterPageProps) {
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [accountType, setAccountType] = useState("Everyday Current Account");
  const [isEmailValid, setIsEmailValid] = useState(false);
  const isRegistrationComplete =
    Boolean(fullName.trim()) &&
    /^\d{10}$/.test(phone) &&
    isEmailValid &&
    Boolean(accountType);

  const submitRegistration = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    onNotify(
      "Demo registration submitted. Connect the registration API to create an account.",
    );
  };

  return (
    <AuthLayout registration>
      <section className="auth-card" aria-label="Registration form">
        <div className="auth-card-brand">
          <Brand />
        </div>
        <form onSubmit={submitRegistration}>
          <div className="field-grid">
            <FormField label="Full legal name" htmlFor="register-name">
              <TextInput
                id="register-name"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                autoComplete="name"
                required
                maxLength={100}
                placeholder="Priya Nair"
              />
            </FormField>
            <FormField
              label="Phone number"
              htmlFor="register-phone"
            >
              <div className="phone-input">
                <span className="phone-prefix" aria-label="Country code +91">+91</span>
                <TextInput
                  id="register-phone"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  required
                  maxLength={10}
                  pattern="[0-9]{10}"
                  placeholder="9876543210"
                />
              </div>
            </FormField>
          </div>
          <FormField
            label="Email address"
            htmlFor="register-email"
          >
            <div className="input-with-button">
              <Mail size={15} aria-hidden="true" />
              <TextInput
                id="register-email"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setIsEmailValid(
                    event.target.validity.valid &&
                    emailFormat.test(event.target.value.trim()),
                  );
                }}
                type="email"
                autoComplete="email"
                required
                maxLength={254}
                placeholder="you@example.com"
                pattern={emailFormat.source}
              />
              <Button
                variant="teal"
                size="small"
                disabled={!isEmailValid}
                onClick={() => onNotify("Demo email verification sent.")}
              >
                <Mail size={14} aria-hidden="true" /> Verify email
              </Button>
            </div>
          </FormField>
          <FormField label="Account type" htmlFor="register-account-type">
            <Select
              id="register-account-type"
              value={accountType}
              onChange={(event) => setAccountType(event.target.value)}
            >
              <option> Current Account</option>
              <option>Savings Account</option>
            </Select>
          </FormField>
          <Button type="submit" fullWidth disabled={!isRegistrationComplete}>
            Create account
          </Button>
        </form>
        <p className="auth-footnote">
          Already have a Customer ID?{" "}
          <button type="button" onClick={onShowLogin}>
            Sign in
          </button>
        </p>
      </section>
    </AuthLayout>
  );
}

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

type RegistrationValues = {
  fullName: string;
  phone: string;
  email: string;
  accountType: string;
};

type RegistrationErrors = Record<keyof RegistrationValues, string>;

function validateRegistration(values: RegistrationValues): RegistrationErrors {
  return {
    fullName: values.fullName.trim() ? "" : "Enter your full legal name.",
    phone: /^\d{10}$/.test(values.phone)
      ? ""
      : "Enter a valid 10-digit phone number.",
    email: emailFormat.test(values.email.trim())
      ? ""
      : "Enter a valid email address.",
    accountType: values.accountType.trim() ? "" : "Select an account type.",
  };
}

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
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<RegistrationErrors>({
    fullName: "",
    phone: "",
    email: "",
    accountType: "",
  });

  const updateField = (field: keyof RegistrationValues, value: string) => {
    const values: RegistrationValues = { fullName, phone, email, accountType };
    values[field] = value;
    if (field === "fullName") setFullName(value);
    if (field === "phone") setPhone(value);
    if (field === "email") setEmail(value);
    if (field === "accountType") setAccountType(value);
    if (hasSubmitted) setFieldErrors(validateRegistration(values));
  };

  const submitRegistration = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setHasSubmitted(true);
    const errors = validateRegistration({ fullName, phone, email, accountType });
    setFieldErrors(errors);
    if (Object.values(errors).some(Boolean)) return;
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
        <form onSubmit={submitRegistration} noValidate>
          <div className="field-grid">
            <FormField
              label="Full legal name"
              htmlFor="register-name"
              error={fieldErrors.fullName}
            >
              <TextInput
                id="register-name"
                value={fullName}
                onChange={(event) => updateField("fullName", event.target.value)}
                autoComplete="name"
                required
                maxLength={100}
                placeholder="Priya Nair"
                aria-invalid={Boolean(fieldErrors.fullName)}
                aria-describedby={fieldErrors.fullName ? "register-name-description" : undefined}
              />
            </FormField>
            <FormField
              label="Phone number"
              htmlFor="register-phone"
              error={fieldErrors.phone}
            >
              <div className="phone-input">
                <span className="phone-prefix" aria-label="Country code +91">+91</span>
                <TextInput
                  id="register-phone"
                  value={phone}
                  onChange={(event) => updateField("phone", event.target.value)}
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  required
                  maxLength={10}
                  pattern="[0-9]{10}"
                  placeholder="9876543210"
                  aria-invalid={Boolean(fieldErrors.phone)}
                  aria-describedby={fieldErrors.phone ? "register-phone-description" : undefined}
                />
              </div>
            </FormField>
          </div>
          <FormField
            label="Email address"
            htmlFor="register-email"
            error={fieldErrors.email}
          >
            <div className="input-with-button">
              <Mail size={15} aria-hidden="true" />
              <TextInput
                id="register-email"
                value={email}
                onChange={(event) => {
                  updateField("email", event.target.value);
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
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? "register-email-description" : undefined}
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
          <FormField
            label="Account type"
            htmlFor="register-account-type"
            error={fieldErrors.accountType}
          >
            <Select
              id="register-account-type"
              value={accountType}
              onChange={(event) => updateField("accountType", event.target.value)}
              aria-invalid={Boolean(fieldErrors.accountType)}
              aria-describedby={fieldErrors.accountType ? "register-account-type-description" : undefined}
            >
              <option> Current Account</option>
              <option>Savings Account</option>
            </Select>
          </FormField>
          <Button type="submit" fullWidth>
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
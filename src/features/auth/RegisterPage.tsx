import { useState } from "react";
import type { SubmitEvent } from "react";
import { AuthLayout } from "./AuthLayout";
import { Brand } from "../../components/layout/Brand";
import { Button } from "../../components/ui/Button";
import { FormField } from "../../components/ui/FormField";
import { Select } from "../../components/ui/Select";
import { TextInput } from "../../components/ui/TextInput";
import type {
  RegistrationInput,
  RegistrationResult,
} from "../../services/httpApi";

type RegisterPageProps = {
  onRegister: (input: RegistrationInput) => Promise<RegistrationResult>;
  onShowLogin: () => void;
  onNotify: (message: string) => void;
};

export function RegisterPage({
  onRegister,
  onShowLogin,
  onNotify,
}: RegisterPageProps) {
  const [registrationError, setRegistrationError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const submitRegistration = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const password = String(formData.get("password") ?? "");
    if (password !== String(formData.get("confirmPassword") ?? "")) {
      setRegistrationError("The passwords do not match.");
      return;
    }

    setRegistrationError("");
    setIsSubmitting(true);
    try {
      const result = await onRegister({
        name: String(formData.get("name") ?? ""),
        phone: String(formData.get("phone") ?? ""),
        email: String(formData.get("email") ?? ""),
        accountType: String(formData.get("accountType") ?? ""),
        password,
        consent: formData.get("consent") === "on",
      });
      onNotify(`Account created. Your Customer ID is ${result.customerId}.`);
      onShowLogin();
    } catch (error) {
      setRegistrationError(
        error instanceof Error
          ? error.message
          : "The account could not be created.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout registration>
      <section className="auth-card" aria-labelledby="auth-heading">
        <div className="auth-card-brand">
          <Brand />
        </div>
        <h2 id="auth-heading">Create your My Bank account</h2>

        <form onSubmit={submitRegistration}>
          <div className="field-grid">
            <FormField label="Full legal name" htmlFor="register-name">
              <TextInput
                id="register-name"
                name="name"
                autoComplete="name"
                required
                maxLength={100}
                placeholder="Srinivas Vasari"
              />
            </FormField>
            <FormField
              label="Phone number"
              htmlFor="register-phone"
              hint="Use an international phone number that can receive SMS."
            >
              <TextInput
                id="register-phone"
                name="phone"
                type="tel"
                autoComplete="tel"
                required
                maxLength={30}
                placeholder="+44 7700 900412"
              />
            </FormField>
          </div>
          <FormField label="Email address" htmlFor="register-email">
            <TextInput
              id="register-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              maxLength={254}
              placeholder="you@example.com"
            />
          </FormField>
          <div className="field-grid">
            <FormField label="Password" htmlFor="register-password">
              <TextInput
                id="register-password"
                name="password"
                type="password"
                autoComplete="new-password"
                required
                minLength={12}
                maxLength={72}
              />
            </FormField>
            <FormField
              label="Confirm password"
              htmlFor="register-confirm-password"
            >
              <TextInput
                id="register-confirm-password"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                required
                minLength={12}
                maxLength={72}
              />
            </FormField>
          </div>
          <FormField label="Account type" htmlFor="register-account-type">
            <Select
              id="register-account-type"
              name="accountType"
              defaultValue="Everyday Current Account"
            >
              <option>Everyday Current Account</option>
              <option>Easy Access Savings</option>
            </Select>
          </FormField>
          <label className="consent-box" htmlFor="data-consent">
            <TextInput
              id="data-consent"
              name="consent"
              type="checkbox"
              required
            />
            <span>
              I consent to My Bank processing my personal and account data for
              identity verification, fraud prevention, and personalised banking
              services in accordance with the Privacy Policy.
            </span>
          </label>
          {registrationError && (
            <p className="inline-error" role="alert">
              {registrationError}
            </p>
          )}
          <Button type="submit" fullWidth disabled={isSubmitting}>
            {isSubmitting ? "Creating account..." : "Create account"}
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

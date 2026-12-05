import type { SubmitEvent } from "react";
import { Mail } from "lucide-react";
import { AuthLayout } from "./AuthLayout";
import { Brand } from "../../components/layout/Brand";
import { Button } from "../../components/ui/Button";
import { FormField } from "../../components/ui/FormField";
import { Select } from "../../components/ui/Select";
import { TextInput } from "../../components/ui/TextInput";

type RegisterPageProps = {
  onShowLogin: () => void;
  onNotify: (message: string) => void;
};

export function RegisterPage({ onShowLogin, onNotify }: RegisterPageProps) {
  const submitRegistration = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    onNotify(
      "Demo registration submitted. Connect the registration API to create an account.",
    );
  };

  return (
    <AuthLayout registration>
      <section className="auth-card" aria-labelledby="auth-heading">
        <div className="auth-card-brand">
          <Brand />
        </div>
        <h2 id="auth-heading">Create your My Bank account</h2>
        <p className="form-subtitle">
          Demo registration only. No account is created until a secure backend
          is connected.
        </p>
        <form onSubmit={submitRegistration}>
          <div className="field-grid">
            <FormField label="Full legal name" htmlFor="register-name">
              <TextInput
                id="register-name"
                autoComplete="name"
                required
                maxLength={100}
                placeholder="Priya Nair"
              />
            </FormField>
            <FormField label="Phone number" htmlFor="register-phone">
              <TextInput
                id="register-phone"
                type="tel"
                autoComplete="tel"
                required
                maxLength={30}
                placeholder="+44 7700 900412"
              />
            </FormField>
          </div>
          <FormField
            label="Email address"
            htmlFor="register-email"
            hint="A production service must deliver your credentials securely after verification."
          >
            <div className="input-with-button">
              <Mail size={15} aria-hidden="true" />
              <TextInput
                id="register-email"
                type="email"
                autoComplete="email"
                required
                maxLength={254}
                placeholder="you@example.com"
                aria-describedby="register-email-description"
              />
              <Button
                variant="teal"
                size="small"
                onClick={() => onNotify("Demo email verification sent.")}
              >
                <Mail size={14} aria-hidden="true" /> Verify email
              </Button>
            </div>
          </FormField>
          <FormField label="Account type" htmlFor="register-account-type">
            <Select
              id="register-account-type"
              defaultValue="Everyday Current Account"
            >
              <option>Everyday Current Account</option>
              <option>Easy Access Savings</option>
            </Select>
          </FormField>
          <label className="consent-box" htmlFor="data-consent">
            <TextInput id="data-consent" type="checkbox" required />
            <span>
              I consent to My Bank processing my personal and account data for
              identity verification, fraud prevention, and personalised banking
              services in accordance with the Privacy Policy.
            </span>
          </label>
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

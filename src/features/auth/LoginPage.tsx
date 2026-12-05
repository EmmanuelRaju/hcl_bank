import { useState } from "react";
import type { SubmitEvent } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Brand } from "../../components/layout/Brand";
import { Button } from "../../components/ui/Button";
import { FormField } from "../../components/ui/FormField";
import { TextInput } from "../../components/ui/TextInput";
import { DEMO_CREDENTIALS } from "../../services/mockSessionService";
import type { DemoCredentials } from "../../services/types";
import { AuthLayout } from "./AuthLayout";

type LoginPageProps = {
  onLogin: (credentials: DemoCredentials) => Promise<void>;
  onShowRegister: () => void;
  onNotify: (message: string) => void;
};

export function LoginPage({
  onLogin,
  onShowRegister,
  onNotify,
}: LoginPageProps) {
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const submitLogin = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setLoginError("");
    setIsSubmitting(true);
    try {
      await onLogin({
        customerId: String(formData.get("customerId") ?? ""),
        password: String(formData.get("password") ?? ""),
      });
    } catch (error) {
      setLoginError(
        error instanceof Error
          ? error.message
          : "Sign-in could not be completed.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout registration={false}>
      <section className="auth-card" aria-labelledby="auth-heading">
        <div className="auth-card-brand">
          <Brand />
        </div>
        <div className="auth-card-title">
          <h2 id="auth-heading">Sign in to My Bank</h2>
          <p className="form-subtitle">
            Enter your Customer ID and password to view your account
          </p>
        </div>
        <form onSubmit={submitLogin}>
          <FormField
            label="Customer ID"
            htmlFor="customer-id"
            hint="Demo account · Sign-in is handled by a local mock session service."
          >
            <TextInput
              id="customer-id"
              name="customerId"
              autoComplete="username"
              required
              maxLength={64}
              defaultValue={DEMO_CREDENTIALS.customerId}
              aria-describedby="customer-id-description"
            />
          </FormField>
          <FormField label="Password" htmlFor="customer-password">
            <div className="password-input">
              <TextInput
                id="customer-password"
                name="password"
                autoComplete="current-password"
                required
                type={passwordVisible ? "text" : "password"}
                defaultValue={DEMO_CREDENTIALS.password}
              />
              <Button
                variant="ghost"
                className="password-toggle"
                aria-label={passwordVisible ? "Hide password" : "Show password"}
                onClick={() => setPasswordVisible((visible) => !visible)}
              >
                {passwordVisible ? <EyeOff size={17} /> : <Eye size={17} />}
              </Button>
            </div>
          </FormField>
          <div className="login-options">
            <label htmlFor="remember-customer-id">
              <TextInput id="remember-customer-id" type="checkbox" /> Remember
              Customer ID
            </label>
            <button
              type="button"
              onClick={() =>
                onNotify(
                  "Password recovery must be implemented by the authentication service.",
                )
              }
            >
              Forgot password?
            </button>
          </div>
          {loginError && (
            <p className="inline-error" role="alert">
              {loginError}
            </p>
          )}
          <Button type="submit" fullWidth disabled={isSubmitting}>
            {isSubmitting ? "Signing in..." : "Sign in to My Bank"}
          </Button>
        </form>
        <p className="auth-footnote">
          New to My Bank?{" "}
          <button type="button" onClick={onShowRegister}>
            Register an account
          </button>
        </p>
      </section>
    </AuthLayout>
  );
}

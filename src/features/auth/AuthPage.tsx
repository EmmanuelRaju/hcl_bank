import { useState } from "react";
import type { FormEvent } from "react";
import { Eye, EyeOff, LockKeyhole, Mail, ShieldCheck } from "lucide-react";
import { Brand } from "../../components/layout/Brand";
import { Button } from "../../components/ui/Button";
import { FormField } from "../../components/ui/FormField";
import { Select } from "../../components/ui/Select";
import { TextInput } from "../../components/ui/TextInput";
import { DEMO_CREDENTIALS } from "../../services/mockSessionService";
import type { DemoCredentials } from "../../services/types";

type AuthPageProps = {
  mode: "login" | "register";
  onLogin: (credentials: DemoCredentials) => Promise<void>;
  onShowLogin: () => void;
  onShowRegister: () => void;
  onNotify: (message: string) => void;
};

export function AuthPage({ mode, onLogin, onShowLogin, onShowRegister, onNotify }: AuthPageProps) {
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isRegister = mode === "register";

  const submitLogin = async (event: FormEvent<HTMLFormElement>) => {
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
      setLoginError(error instanceof Error ? error.message : "Sign-in could not be completed.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const submitRegistration = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onNotify("Demo registration submitted. Connect the registration API to create an account.");
  };

  return (
    <div className="auth-page">
      <a className="skip-link" href="#auth-content">Skip to sign-in form</a>
      <aside className="auth-aside">
        <Brand />
        <div className="auth-pitch">
          <h1>{isRegister ? "Open your personal account in minutes." : "Clear, calm banking built around your everyday goals."}</h1>
          <p>
            {isRegister
              ? "Choose an Everyday Current or Savings account with transparent privacy controls and instant internal transfers."
              : "Check your balance, review recent activity, and send internal transfers protected by one-time passcode verification."}
          </p>
          <div className="pitch-divider" />
          <div className="pitch-feature">
            <ShieldCheck size={18} aria-hidden="true" />
            <div>
              <strong>{isRegister ? "Privacy by design" : "Protected sessions"}</strong>
              <span>{isRegister ? "Personal data should only be used with clear consent and a defined purpose." : "A real JWT-backed session must be implemented and enforced by the API."}</span>
            </div>
          </div>
          <div className="pitch-feature">
            <LockKeyhole size={18} aria-hidden="true" />
            <div>
              <strong>{isRegister ? "Email verification" : "OTP transfer verification"}</strong>
              <span>{isRegister ? "A production service must verify the address before account creation." : "The backend must issue, deliver, expire, and verify transfer passcodes."}</span>
            </div>
          </div>
        </div>
        <div className="auth-footer">
          <span>My Bank UK Ltd.</span>
          <button type="button" onClick={() => onNotify("Privacy policy preview coming soon.")}>Privacy &amp; Data Protection</button>
          <button type="button" onClick={() => onNotify("Security centre preview coming soon.")}>Security Centre</button>
        </div>
      </aside>
      <main className="auth-main" id="auth-content">
        <section className="auth-card" aria-labelledby="auth-heading">
          {isRegister ? (
            <>
              <h2 id="auth-heading">Create your My Bank account</h2>
              <p className="form-subtitle">Demo registration only. No account is created until a secure backend is connected.</p>
              <form onSubmit={submitRegistration}>
                <div className="field-grid">
                  <FormField label="Full legal name" htmlFor="register-name">
                    <TextInput id="register-name" autoComplete="name" required maxLength={100} placeholder="Priya Nair" />
                  </FormField>
                  <FormField label="Phone number" htmlFor="register-phone">
                    <TextInput id="register-phone" type="tel" autoComplete="tel" required maxLength={30} placeholder="+44 7700 900412" />
                  </FormField>
                </div>
                <FormField label="Email address" htmlFor="register-email" hint="A production service must deliver your credentials securely after verification.">
                  <div className="input-with-button">
                    <Mail size={15} aria-hidden="true" />
                    <TextInput id="register-email" type="email" autoComplete="email" required maxLength={254} placeholder="you@example.com" aria-describedby="register-email-description" />
                    <Button variant="teal" size="small" onClick={() => onNotify("Demo email verification sent.")}><Mail size={14} aria-hidden="true" /> Verify email</Button>
                  </div>
                </FormField>
                <FormField label="Account type" htmlFor="register-account-type">
                  <Select id="register-account-type" defaultValue="Everyday Current Account">
                    <option>Everyday Current Account</option>
                    <option>Easy Access Savings</option>
                  </Select>
                </FormField>
                <label className="consent-box" htmlFor="data-consent">
                  <TextInput id="data-consent" type="checkbox" required />
                  <span>I consent to My Bank processing my personal and account data for identity verification, fraud prevention, and personalised banking services in accordance with the Privacy Policy.</span>
                </label>
                <Button type="submit" fullWidth>Create account</Button>
              </form>
              <p className="auth-footnote">Already have a Customer ID? <button type="button" onClick={onShowLogin}>Sign in</button></p>
            </>
          ) : (
            <>
              <div className="auth-card-title">
                <h2 id="auth-heading">Sign in to My Bank</h2>
                <p className="form-subtitle">Enter your Customer ID and password to view your account</p>
              </div>
              <form onSubmit={submitLogin}>
                <FormField label="Customer ID" htmlFor="customer-id" hint="Demo account · Sign-in is handled by a local mock session service.">
                  <TextInput id="customer-id" name="customerId" autoComplete="username" required maxLength={64} defaultValue={DEMO_CREDENTIALS.customerId} aria-describedby="customer-id-description" />
                </FormField>
                <FormField label="Password" htmlFor="customer-password">
                  <div className="password-input">
                    <TextInput id="customer-password" name="password" autoComplete="current-password" required type={passwordVisible ? "text" : "password"} defaultValue={DEMO_CREDENTIALS.password} />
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
                  <label htmlFor="remember-customer-id"><TextInput id="remember-customer-id" type="checkbox" /> Remember Customer ID</label>
                  <button type="button" onClick={() => onNotify("Password recovery must be implemented by the authentication service.")}>Forgot password?</button>
                </div>
                {loginError && <p className="inline-error" role="alert">{loginError}</p>}
                <Button type="submit" fullWidth disabled={isSubmitting}>{isSubmitting ? "Signing in..." : "Sign in to My Bank"}</Button>
              </form>
              <p className="auth-footnote">New to My Bank? <button type="button" onClick={onShowRegister}>Register an account</button></p>
            </>
          )}
        </section>
        <div className="demo-note"><span className="demo-dot" /> Frontend demo · No real banking service connected</div>
      </main>
    </div>
  );
}

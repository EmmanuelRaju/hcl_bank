import type { ReactNode } from "react";
import { LockKeyhole, ShieldCheck } from "lucide-react";
import { Brand } from "../../components/layout/Brand";

type AuthLayoutProps = {
  registration: boolean;
  onNotify: (message: string) => void;
  children: ReactNode;
};

export function AuthLayout({ registration, onNotify, children }: AuthLayoutProps) {
  return (
    <div className="auth-page">
      <a className="skip-link" href="#auth-content">
        Skip to {registration ? "registration" : "sign-in"} form
      </a>
      <aside className="auth-aside">
        <Brand />
        <div className="auth-pitch">
          <h1>
            {registration
              ? "Open your personal account in minutes."
              : "Clear, calm banking built around your everyday goals."}
          </h1>
          <p>
            {registration
              ? "Choose an Everyday Current or Savings account with transparent privacy controls and instant internal transfers."
              : "Check your balance, review recent activity, and send internal transfers protected by one-time passcode verification."}
          </p>
          <div className="pitch-divider" />
          <div className="pitch-feature">
            <ShieldCheck size={18} aria-hidden="true" />
            <div>
              <strong>{registration ? "Privacy by design" : "Protected sessions"}</strong>
              <span>
                {registration
                  ? "Personal data should only be used with clear consent and a defined purpose."
                  : "A real JWT-backed session must be implemented and enforced by the API."}
              </span>
            </div>
          </div>
          <div className="pitch-feature">
            <LockKeyhole size={18} aria-hidden="true" />
            <div>
              <strong>{registration ? "Email verification" : "OTP transfer verification"}</strong>
              <span>
                {registration
                  ? "A production service must verify the address before account creation."
                  : "The backend must issue, deliver, expire, and verify transfer passcodes."}
              </span>
            </div>
          </div>
        </div>
        <div className="auth-footer">
          <span>My Bank UK Ltd.</span>
          <button type="button" onClick={() => onNotify("Privacy policy preview coming soon.")}>
            Privacy &amp; Data Protection
          </button>
          <button type="button" onClick={() => onNotify("Security centre preview coming soon.")}>
            Security Centre
          </button>
        </div>
      </aside>
      <main className="auth-main" id="auth-content">
        {children}
        <div className="demo-note"><span className="demo-dot" /> Frontend demo · No real banking service connected</div>
      </main>
    </div>
  );
}

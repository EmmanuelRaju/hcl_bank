import { Clock3 } from "lucide-react";
import { Brand } from "../../components/layout/Brand";
import { Button } from "../../components/ui/Button";
import { AuthLayout } from "./AuthLayout";

type SessionTimeoutPageProps = {
  onSignIn: () => void;
};

export function SessionTimeoutPage({ onSignIn }: SessionTimeoutPageProps) {
  return (
    <AuthLayout registration={false}>
      <section className="auth-card session-timeout-card">
        <div className="auth-card-brand">
          <Brand />
        </div>
        <div className="session-timeout-icon" aria-hidden="true">
          <Clock3 size={24} />
        </div>
        <h2>Session timed out</h2>
        <p className="form-subtitle">
          You were signed out because there was no activity. Sign in again to
          continue securely.
        </p>
        <Button fullWidth onClick={onSignIn}>
          Return to sign in
        </Button>
      </section>
    </AuthLayout>
  );
}

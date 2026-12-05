import type { ReactNode } from "react";

type AuthLayoutProps = {
  registration: boolean;
  children: ReactNode;
};

export function AuthLayout({ registration, children }: AuthLayoutProps) {
  return (
    <div className={`auth-page${registration ? " auth-page-register" : ""}`}>
      <a className="skip-link" href="#auth-content">
        Skip to {registration ? "registration" : "sign-in"} form
      </a>
      <main className="auth-main" id="auth-content">
        {children}
      </main>
    </div>
  );
}

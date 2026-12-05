import { useState } from "react";
import {
  ArrowLeftRight,
  FileText,
  Landmark,
  LogOut,
  Menu,
  UsersRound,
  X,
} from "lucide-react";
import type { ReactNode } from "react";
import type { Screen } from "../../domain/types";
import { Avatar } from "./Avatar";
import { Brand } from "./Brand";
import { Button } from "../ui/Button";

type AppShellProps = {
  screen: Screen;
  displayName: string;
  customerId: string;
  onNavigate: (screen: Screen) => void;
  onSignOut: () => void;
  onHelp: () => void;
  children: ReactNode;
};

const navigation: { screen: Screen; label: string; icon: typeof Landmark }[] = [
  { screen: "dashboard", label: "Dashboard", icon: Landmark },
  { screen: "account", label: "Account Details", icon: FileText },
  { screen: "transfer", label: "Fund Transfer", icon: ArrowLeftRight },
  { screen: "beneficiaries", label: "Beneficiaries", icon: UsersRound },
];

export function AppShell({
  screen,
  displayName,
  customerId,
  onNavigate,
  onSignOut,
  onHelp,
  children,
}: AppShellProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join("")
    .toUpperCase();
  const navigate = (nextScreen: Screen) => {
    onNavigate(nextScreen);
    setMenuOpen(false);
  };

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <header className="topbar">
        <div className="topbar-inner">
          <button
            className="brand-button"
            onClick={() => navigate("dashboard")}
            aria-label="My Bank home"
          >
            <Brand compact />
          </button>
          <Button
            variant="ghost"
            className="mobile-menu-button"
            aria-label={menuOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={menuOpen}
            aria-controls="main-navigation"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={19} /> : <Menu size={19} />}
          </Button>
          <nav
            id="main-navigation"
            className={`main-nav${menuOpen ? " nav-open" : ""}`}
            aria-label="Main navigation"
          >
            {navigation.map(({ screen: destination, label, icon: Icon }) => (
              <Button
                key={destination}
                variant="ghost"
                className={`nav-button${screen === destination ? " nav-active" : ""}`}
                aria-current={screen === destination ? "page" : undefined}
                onClick={() => navigate(destination)}
              >
                <Icon size={14} aria-hidden="true" />
                {label}
              </Button>
            ))}
          </nav>
          <div className="profile-menu">
            <Avatar initials={initials} />
            <div className="profile-label">
              <strong>{displayName}</strong>
              <span>{customerId}</span>
            </div>
            <span className="topbar-divider" aria-hidden="true" />
            <Button
              variant="ghost"
              className="signout-button"
              onClick={onSignOut}
            >
              <LogOut size={14} aria-hidden="true" />
              <span>Sign out</span>
            </Button>
          </div>
        </div>
      </header>
      <main className="page-container" id="main-content">
        {children}
      </main>
      <footer className="app-footer">
        <span>© 2026 My Bank UK Ltd.</span>
        <span>
          <span className="footer-shield" aria-hidden="true">
            ●
          </span>{" "}
          Protected demo environment
        </span>
        <button type="button" onClick={onHelp}>
          Help
        </button>
      </footer>
    </div>
  );
}

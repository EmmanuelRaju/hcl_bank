import { useCallback, useEffect, useRef, useState } from "react";
import type {
  Beneficiary,
  Screen,
  TransferDraft,
  Transaction,
} from "../domain/types";
import { AppShell } from "../components/layout/AppShell";
import { Button } from "../components/ui/Button";
import { ErrorBoundary } from "../components/ui/ErrorBoundary";
import { Modal } from "../components/ui/Modal";
import { Toast } from "../components/ui/Toast";
import { AccountDetailsPage } from "../features/account/AccountDetailsPage";
import { LoginPage } from "../features/auth/LoginPage";
import { RegisterPage } from "../features/auth/RegisterPage";
import { SessionTimeoutPage } from "../features/auth/SessionTimeoutPage";
import { BeneficiariesPage } from "../features/beneficiaries/BeneficiariesPage";
import { DashboardPage } from "../features/dashboard/DashboardPage";
import { TransferPage } from "../features/transfer/TransferPage";
import { mockBankingService, mockSessionService } from "../services/mockServices";
import type { AccountSnapshot, DemoCredentials, DemoSession } from "../services/types";

type AppScreen = "login" | "register" | "sessionTimeout" | Screen;
const SESSION_TIMEOUT_PATH = "/session-timeout";
const SESSION_WARNING_DURATION_MS = 60 * 1000;

function isAuthScreen(screen: AppScreen): screen is "login" | "register" {
  return screen === "login" || screen === "register";
}

export default function DemoApp() {
  const [session, setSession] = useState<DemoSession | null>(() => mockSessionService.getCurrentSession());
  const [screen, setScreen] = useState<AppScreen>(() => (session ? readSavedScreen() : "login"));
  const [balance, setBalance] = useState(0);
  const [accountNumber, setAccountNumber] = useState("");
  const [accountType, setAccountType] = useState("");
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([]);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [selectedBeneficiary, setSelectedBeneficiary] = useState(1);
  const [lastTransfer, setLastTransfer] = useState("");
  const [toast, setToast] = useState("");
  const [showIdleWarning, setShowIdleWarning] = useState(false);
  const [idleSecondsRemaining, setIdleSecondsRemaining] = useState(60);
  const toastTimer = useRef<number | null>(null);
  const isSigningOut = useRef(false);
  const recordActivityRef = useRef<() => void>(() => {});

  const notify = useCallback((message: string) => {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = window.setTimeout(() => {
      setToast("");
      toastTimer.current = null;
    }, 3200);
  }, []);

  useEffect(
    () => () => {
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    },
    [],
  );

  const setSnapshot = useCallback((snapshot: AccountSnapshot) => {
    setBalance(snapshot.balance);
    setAccountNumber(snapshot.accountNumber);
    setAccountType(snapshot.accountType);
    setTransactions(snapshot.transactions);
    setBeneficiaries(snapshot.beneficiaries);
  }, []);

  useEffect(() => {
    let active = true;
    const restoreSession = async () => {
      if (window.location.pathname === SESSION_TIMEOUT_PATH) {
        try {
          await authApi.endSession();
        } catch (error) {
          if (active) {
            notify(
              error instanceof Error
                ? error.message
                : "The expired session could not be cleared.",
            );
          }
        } finally {
          if (active) setIsCheckingSession(false);
        }
        return;
      }
      try {
        const currentSession = await authApi.getCurrentSession();
        if (!currentSession) return;
        const snapshot = await bankingApi.getSnapshot();
        if (!active) return;
        setSession(currentSession);
        setSnapshot(snapshot);
        setScreen("dashboard");
      } catch (error) {
        if (active) {
          notify(
            error instanceof Error
              ? error.message
              : "The session could not be restored.",
          );
        }
      } finally {
        if (active) setIsCheckingSession(false);
      }
    };
    void restoreSession();
    return () => {
      active = false;
    };
  }, [notify, setSnapshot]);

  const navigate = useCallback((destination: Screen) => {
    setScreen(destination);
  }, []);

  const signOut = useCallback((message = "") => {
    mockSessionService.endSession();
    mockBankingService.reset();
    saveScreen(null);
    setSession(null);
    setScreen("login");
    setBalance(0);
    setTransactions([]);
    setBeneficiaries([]);
    setSelectedBeneficiary(1);
    setLastTransfer("");
    setToast(message);
  }, []);

  useEffect(() => {
    if (session === null) return undefined;
    let idleTimer: number;
    let warningTicker: number | null = null;
    let lastActivityAt = 0;
    let lastHeartbeatAt = Date.now();
    let heartbeatInFlight = false;
    const heartbeatIntervalMs = Math.max(
      250,
      Math.min(15 * 1000, Math.floor(session.idleTimeoutMs / 3)),
    );
    return () => window.clearTimeout(timer);
  }, [session, signOut]);
  // A session restored from sessionStorage after a refresh needs its account data reloaded.
  const restoredSession = useRef(session !== null);
  useEffect(() => {
    if (!restoredSession.current) return;
    restoredSession.current = false;
    mockBankingService.getSnapshot()
      .then(setSnapshot)
      .catch(() => signOut("Your demo session expired. Please sign in again."));
  }, [setSnapshot, signOut]);
  useEffect(() => {
    if (!isAuthScreen(screen)) saveScreen(screen);
  }, [screen]);

  const signIn = async (credentials: DemoCredentials) => {
    const signedInSession = await mockSessionService.signIn(credentials);
    try {
      const snapshot = await bankingApi.getSnapshot();
      isSigningOut.current = false;
      setSnapshot(snapshot);
      setSession(signedInSession);
      setScreen("dashboard");
    } catch (error) {
      mockSessionService.endSession();
      throw error;
    }
  };

  const register = (input: Parameters<typeof authApi.register>[0]) =>
    authApi.register(input);

  const completeTransfer = async (
    draft: TransferDraft,
    challengeId: string,
    otp: string,
  ) => {
    const receipt = await bankingApi.completeTransfer(draft, challengeId, otp);
    setSnapshot(receipt.snapshot);
    setLastTransfer(receipt.confirmation);
    setScreen("dashboard");
    notify(
      "Demo transfer complete. Your sample account balance has been updated.",
    );
  };

  const addBeneficiary = async (value: Omit<Beneficiary, "id">) => {
    const snapshot = await bankingApi.addBeneficiary(value);
    setSnapshot(snapshot);
    setSelectedBeneficiary(
      snapshot.beneficiaries[snapshot.beneficiaries.length - 1].id,
    );
    notify("Beneficiary added to demo data.");
  };

  const updateBeneficiary = async (updated: Beneficiary) => {
    setSnapshot(await bankingApi.updateBeneficiary(updated));
    notify("Beneficiary details updated in demo data.");
  };

  const deleteBeneficiary = async (deleted: Beneficiary) => {
    const snapshot = await bankingApi.removeBeneficiary(deleted.id);
    setSnapshot(snapshot);
    if (selectedBeneficiary === deleted.id) {
      setSelectedBeneficiary(snapshot.beneficiaries[0]?.id ?? 0);
    }
    notify(`${deleted.name} removed from demo beneficiaries.`);
  };

  if (isAuthScreen(screen)) {
    return (
      <>
        <ErrorBoundary title="Sign-in screen unavailable">
          {screen === "login" ? (
            <LoginPage
              onLogin={signIn}
              onShowRegister={() => setScreen("register")}
              onNotify={notify}
            />
          ) : (
            <RegisterPage
              onRegister={register}
              onShowLogin={() => setScreen("login")}
              onNotify={notify}
            />
          )}
        </ErrorBoundary>
        {toast && <Toast message={toast} />}
      </>
    );
  }

  if (screen === "sessionTimeout") {
    return (
      <>
        <SessionTimeoutPage
          onSignIn={() => {
            isSigningOut.current = false;
            window.history.replaceState(null, "", "/");
            setScreen("login");
          }}
        />
        {toast && <Toast message={toast} />}
      </>
    );
  }

  return (
    <>
      <AppShell
        screen={screen}
        displayName={session?.displayName ?? "My Bank customer"}
        customerId={session?.customerId ?? ""}
        onNavigate={navigate}
        onSignOut={() => void signOut()}
        onHelp={() => notify("Help centre preview coming soon.")}
      >
        <ErrorBoundary key={screen} title="This page couldn't load">
          {screen === "dashboard" && (
            <DashboardPage
              displayName={session?.displayName ?? "My Bank customer"}
              accountNumber={accountNumber}
              accountType={accountType}
              balance={balance}
              transactions={transactions}
              beneficiaries={beneficiaries}
              lastTransfer={lastTransfer}
              onDismissTransfer={() => setLastTransfer("")}
              onNavigate={navigate}
              onNotify={notify}
            />
          )}
          {screen === "account" && (
            <AccountDetailsPage
              balance={balance}
              accountNumber={accountNumber}
              accountType={accountType}
              customerId={session?.customerId ?? ""}
              displayName={session?.displayName ?? "My Bank customer"}
              email={session?.email ?? ""}
              phone={session?.phone ?? null}
              transactions={transactions}
              onNavigate={navigate}
            />
          )}
          {screen === "beneficiaries" && (
            <BeneficiariesPage
              beneficiaries={beneficiaries}
              onAdd={addBeneficiary}
              onUpdate={updateBeneficiary}
              onDelete={deleteBeneficiary}
              onSendFunds={(id) => {
                setSelectedBeneficiary(id);
                navigate("transfer");
              }}
            />
          )}
          {screen === "transfer" && (
            <TransferPage
              balance={balance}
              accountNumber={accountNumber}
              accountType={accountType}
              beneficiaries={beneficiaries}
              selectedBeneficiary={selectedBeneficiary}
              onSelectBeneficiary={setSelectedBeneficiary}
              onComplete={completeTransfer}
              onRequestOtp={() => bankingApi.requestOtp()}
              onNotify={notify}
              onCancel={() => navigate("dashboard")}
              onManageBeneficiaries={() => navigate("beneficiaries")}
            />
          )}
        </ErrorBoundary>
      </AppShell>
      {showIdleWarning && (
        <Modal
          title="Session expiring soon"
          onClose={() => recordActivityRef.current()}
        >
          <p className="idle-session-copy">
            You have been inactive. For your security, you will be signed out
            when this countdown ends.
          </p>
          <p
            className="idle-session-countdown"
            role="timer"
            aria-label={`${idleSecondsRemaining} seconds remain before sign out`}
          >
            {`${String(Math.floor(idleSecondsRemaining / 60)).padStart(2, "0")}:${String(idleSecondsRemaining % 60).padStart(2, "0")}`}
          </p>
          <div className="modal-actions">
            <Button variant="outline" onClick={() => void signOut("", true)}>
              Sign out now
            </Button>
            <Button onClick={() => recordActivityRef.current()}>
              Stay signed in
            </Button>
          </div>
        </Modal>
      )}
      {toast && <Toast message={toast} />}
    </>
  );
}

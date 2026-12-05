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
import { ApiError, authApi, bankingApi } from "../services/httpApi";
import { getTimeBasedGreeting } from "../domain/format";
import type { AccountSnapshot, DemoCredentials } from "../services/types";
import type { AuthSession } from "../services/httpApi";

type AppScreen = "login" | "register" | "sessionTimeout" | Screen;
const SESSION_TIMEOUT_PATH = "/session-timeout";
const SESSION_WARNING_DURATION_MS = 60 * 1000;

function isAuthScreen(screen: AppScreen): screen is "login" | "register" {
  return screen === "login" || screen === "register";
}

export default function DemoApp() {
  const [screen, setScreen] = useState<AppScreen>(() =>
    window.location.pathname === SESSION_TIMEOUT_PATH
      ? "sessionTimeout"
      : "login",
  );
  const [balance, setBalance] = useState(0);
  const [accountNumber, setAccountNumber] = useState("");
  const [accountType, setAccountType] = useState("");
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([]);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [dashboardGreeting, setDashboardGreeting] = useState("");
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
        setDashboardGreeting(getTimeBasedGreeting(Date.now()));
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
    if (destination === "dashboard") {
      setDashboardGreeting(getTimeBasedGreeting(Date.now()));
    }
    setScreen(destination);
  }, []);

  const signOut = useCallback(
    async (message = "", timedOut = false) => {
      if (isSigningOut.current) return;
      isSigningOut.current = true;
      let signOutError: unknown;
      try {
        await authApi.endSession();
      } catch (error) {
        signOutError = error;
      }
      setSession(null);
      setScreen(timedOut ? "sessionTimeout" : "login");
      window.history.replaceState(
        null,
        "",
        timedOut ? SESSION_TIMEOUT_PATH : "/",
      );
      setShowIdleWarning(false);
      setBalance(0);
      setAccountNumber("");
      setAccountType("");
      setTransactions([]);
      setBeneficiaries([]);
      setSelectedBeneficiary(1);
      setLastTransfer("");
      if (signOutError) {
        notify(
          signOutError instanceof Error
            ? signOutError.message
            : "Sign-out could not be completed.",
        );
      } else if (message && !timedOut) {
        notify(message);
      } else {
        setToast("");
      }
    },
    [notify],
  );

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
    const clearWarningTicker = () => {
      if (warningTicker !== null) {
        window.clearInterval(warningTicker);
        warningTicker = null;
      }
    };
    const startWarningCountdown = () => {
      setShowIdleWarning(true);
      setIdleSecondsRemaining(Math.ceil(SESSION_WARNING_DURATION_MS / 1000));
      const deadline = Date.now() + SESSION_WARNING_DURATION_MS;
      warningTicker = window.setInterval(() => {
        const secondsRemaining = Math.ceil((deadline - Date.now()) / 1000);
        if (secondsRemaining <= 0) {
          clearWarningTicker();
          void signOut("", true);
          return;
        }
        setIdleSecondsRemaining(secondsRemaining);
      }, 1000);
    };
    const resetIdleTimer = () => {
      window.clearTimeout(idleTimer);
      clearWarningTicker();
      setShowIdleWarning(false);
      setIdleSecondsRemaining(Math.ceil(SESSION_WARNING_DURATION_MS / 1000));
      idleTimer = window.setTimeout(
        startWarningCountdown,
        Math.max(0, session.idleTimeoutMs - SESSION_WARNING_DURATION_MS),
      );
    };
    const handleActivity = () => {
      const now = Date.now();
      if (now - lastActivityAt < 1000) return;
      lastActivityAt = now;
      resetIdleTimer();
      if (heartbeatInFlight || now - lastHeartbeatAt < heartbeatIntervalMs) {
        return;
      }

      lastHeartbeatAt = now;
      heartbeatInFlight = true;
      void authApi
        .keepAlive()
        .catch((error: unknown) => {
          if (error instanceof ApiError && error.status === 401) {
            void signOut("Your session expired. Please sign in again.", true);
            return;
          }
          notify(
            error instanceof Error
              ? `Your session could not be renewed: ${error.message}`
              : "Your session could not be renewed.",
          );
        })
        .finally(() => {
          heartbeatInFlight = false;
        });
    };
    recordActivityRef.current = handleActivity;
    const activityEvents = [
      // "pointerdown",
      // "pointermove",
      // "keydown",
      // "touchstart",
      // "scroll",
      // "wheel",
    ] as const;
    resetIdleTimer();
    activityEvents.forEach((eventName) =>
      window.addEventListener(eventName, handleActivity, { passive: true }),
    );
    return () => {
      window.clearTimeout(idleTimer);
      clearWarningTicker();
      recordActivityRef.current = () => {};
      activityEvents.forEach((eventName) =>
        window.removeEventListener(eventName, handleActivity),
      );
    };
  }, [session, signOut, notify]);

  const signIn = async (credentials: DemoCredentials) => {
    const signedInSession = await authApi.signIn(credentials);
    try {
      const snapshot = await bankingApi.getSnapshot();
      isSigningOut.current = false;
      setSnapshot(snapshot);
      setSession(signedInSession);
      setDashboardGreeting(getTimeBasedGreeting(Date.now()));
      setScreen("dashboard");
    } catch (error) {
      await authApi.endSession();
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
    if (receipt.phoneNumber) {
      setSession((currentSession) =>
        currentSession
          ? { ...currentSession, phone: receipt.phoneNumber ?? null }
          : currentSession,
      );
    }
    setSnapshot(receipt.snapshot);
    setLastTransfer(receipt.confirmation);
    setDashboardGreeting(getTimeBasedGreeting(Date.now()));
    setScreen("dashboard");
    try {
      setSnapshot(await bankingApi.getSnapshot());
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "The latest account balance could not be loaded.";
      notify(
        `Transfer completed, but the dashboard balance could not be refreshed. ${message}`,
      );
      return;
    }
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

  if (isCheckingSession) {
    return (
      <div className="auth-page">
        <main className="auth-main" role="status">
          Checking your secure session...
        </main>
      </div>
    );
  }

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
              greeting={dashboardGreeting}
              signedInAt={session?.signedInAt ?? null}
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
              onRequestOtp={(method) => bankingApi.requestOtp(method)}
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

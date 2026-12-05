import { useCallback, useEffect, useRef, useState } from "react";
import type { Beneficiary, Screen, TransferDraft, Transaction } from "../domain/types";
import { AppShell } from "../components/layout/AppShell";
import { ErrorBoundary } from "../components/ui/ErrorBoundary";
import { Toast } from "../components/ui/Toast";
import { AccountDetailsPage } from "../features/account/AccountDetailsPage";
import { LoginPage } from "../features/auth/LoginPage";
import { RegisterPage } from "../features/auth/RegisterPage";
import { BeneficiariesPage } from "../features/beneficiaries/BeneficiariesPage";
import { DashboardPage } from "../features/dashboard/DashboardPage";
import { TransferPage } from "../features/transfer/TransferPage";
import { mockBankingService, mockSessionService } from "../services/mockServices";
import type { AccountSnapshot, DemoCredentials, DemoSession } from "../services/types";

type AppScreen = "login" | "register" | Screen;

function isAuthScreen(screen: AppScreen): screen is "login" | "register" {
  return screen === "login" || screen === "register";
}

export default function DemoApp() {
  const [screen, setScreen] = useState<AppScreen>("login");
  const [balance, setBalance] = useState(0);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([]);
  const [session, setSession] = useState<DemoSession | null>(null);
  const [selectedBeneficiary, setSelectedBeneficiary] = useState(1);
  const [lastTransfer, setLastTransfer] = useState("");
  const [toast, setToast] = useState("");
  const toastTimer = useRef<number | null>(null);

  const notify = useCallback((message: string) => {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = window.setTimeout(() => {
      setToast("");
      toastTimer.current = null;
    }, 3200);
  }, []);

  useEffect(() => () => {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
  }, []);

  const setSnapshot = useCallback((snapshot: AccountSnapshot) => {
    setBalance(snapshot.balance);
    setTransactions(snapshot.transactions);
    setBeneficiaries(snapshot.beneficiaries);
  }, []);

  const navigate = useCallback((destination: Screen) => {
    setScreen(destination);
  }, []);

  const signOut = useCallback((message = "") => {
    mockSessionService.endSession();
    mockBankingService.reset();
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
    const timer = window.setTimeout(
      () => signOut("Your demo session expired. Please sign in again."),
      Math.max(0, session.expiresAt - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [session, signOut]);

  const signIn = async (credentials: DemoCredentials) => {
    const signedInSession = await mockSessionService.signIn(credentials);
    try {
      const snapshot = await mockBankingService.getSnapshot();
      setSnapshot(snapshot);
      setSession(signedInSession);
      setScreen("dashboard");
    } catch (error) {
      mockSessionService.endSession();
      throw error;
    }
  };

  const completeTransfer = async (
    draft: TransferDraft,
    challengeId: string,
    otp: string,
  ) => {
    const receipt = await mockBankingService.completeTransfer(draft, challengeId, otp);
    setSnapshot(receipt.snapshot);
    setLastTransfer(receipt.confirmation);
    setScreen("dashboard");
    notify("Demo transfer complete. Your sample account balance has been updated.");
  };

  const addBeneficiary = async (value: Omit<Beneficiary, "id">) => {
    const snapshot = await mockBankingService.addBeneficiary(value);
    setSnapshot(snapshot);
    setSelectedBeneficiary(snapshot.beneficiaries[snapshot.beneficiaries.length - 1].id);
    notify("Beneficiary added to demo data.");
  };

  const updateBeneficiary = async (updated: Beneficiary) => {
    setSnapshot(await mockBankingService.updateBeneficiary(updated));
    notify("Beneficiary details updated in demo data.");
  };

  const deleteBeneficiary = async (deleted: Beneficiary) => {
    const snapshot = await mockBankingService.removeBeneficiary(deleted.id);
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
              onShowLogin={() => setScreen("login")}
              onNotify={notify}
            />
          )}
        </ErrorBoundary>
        {toast && <Toast message={toast} />}
      </>
    );
  }

  return (
    <>
      <AppShell
        screen={screen}
        onNavigate={navigate}
        onSignOut={() => signOut()}
        onHelp={() => notify("Help centre preview coming soon.")}
      >
        <ErrorBoundary key={screen} title="This page couldn't load">
          {screen === "dashboard" && (
            <DashboardPage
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
            <AccountDetailsPage balance={balance} transactions={transactions} onNavigate={navigate} />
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
              beneficiaries={beneficiaries}
              selectedBeneficiary={selectedBeneficiary}
              onSelectBeneficiary={setSelectedBeneficiary}
              onComplete={completeTransfer}
              onRequestOtp={(method) => mockBankingService.requestOtp(method)}
              onNotify={notify}
              onCancel={() => navigate("dashboard")}
              onManageBeneficiaries={() => navigate("beneficiaries")}
            />
          )}
        </ErrorBoundary>
      </AppShell>
      {toast && <Toast message={toast} />}
    </>
  );
}

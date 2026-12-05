import {
  ArrowRight,
 
} from "lucide-react";
import type {  Screen, Transaction } from "../../../domain/types";
import { Button } from "../../../components/ui/Button";
import { TransactionTable } from "../../../components/ui/TransactionTable";

export function RecentActivity({ transactions, onNavigate }: { transactions: Transaction[]; onNavigate: (screen: Screen) => void }) {
  return (
    <section className="activity-section">
      <div className="section-heading">
        <div><h2>Recent activity</h2><p>Your latest account transactions</p></div>
        <Button variant="ghost" className="text-link" onClick={() => onNavigate("account")}>
          See last 10 transactions <ArrowRight size={14} aria-hidden="true" />
        </Button>
      </div>
      <TransactionTable transactions={transactions.slice(0, 4)} compact />
    </section>
  );
}
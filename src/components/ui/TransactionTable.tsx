import type { Transaction } from "../../domain/types";
import { formatMoney } from "../../domain/format";
import { EmptyState } from "./EmptyState";

type TransactionTableProps = {
  transactions: Transaction[];
  compact?: boolean;
};

export function TransactionTable({ transactions, compact = false }: TransactionTableProps) {
  if (!transactions.length) {
    return <EmptyState title="No transactions found" text="Try changing your search or filters." />;
  }

  return (
    <div className="table-card">
      <table className="data-table">
        <caption className="sr-only">Account transactions</caption>
        <thead>
          <tr>
            <th scope="col">Transaction date</th>
            {!compact && <th scope="col">Account / Reference</th>}
            <th scope="col">Remarks</th>
            <th scope="col">Type</th>
            <th scope="col" className="align-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {transactions.map((transaction, index) => (
            <tr key={`${transaction.date}-${transaction.remarks}-${index}`}>
              <td className="mono">{transaction.date}</td>
              {!compact && <td className="mono">{transaction.reference}</td>}
              <td>{transaction.remarks}</td>
              <td><span className={`type-pill type-${transaction.type === "CR" ? "credit" : "debit"}`}>{transaction.type}</span></td>
              <td className={`align-right mono amount-${transaction.type.toLowerCase()}`}>
                {transaction.type === "CR" ? "+" : "−"}{formatMoney(transaction.amount)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

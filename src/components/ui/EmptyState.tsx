import type { ReactNode } from "react";
import { FileText } from "lucide-react";

type EmptyStateProps = {
  title: string;
  text: string;
  action?: ReactNode;
};

export function EmptyState({ title, text, action }: EmptyStateProps) {
  return (
    <div className="empty-state">
      <div className="empty-icon" aria-hidden="true"><FileText size={20} /></div>
      <strong>{title}</strong>
      <span>{text}</span>
      {action}
    </div>
  );
}

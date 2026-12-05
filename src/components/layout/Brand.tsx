import { Landmark } from "lucide-react";

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`brand${compact ? " brand-compact" : ""}`}>
      <span className="brand-mark" aria-hidden="true"><Landmark size={compact ? 17 : 18} strokeWidth={2.2} /></span>
      <span className="brand-copy">
        <strong>My Bank</strong>
        {!compact && <small>Personal Banking Portal</small>}
      </span>
    </div>
  );
}

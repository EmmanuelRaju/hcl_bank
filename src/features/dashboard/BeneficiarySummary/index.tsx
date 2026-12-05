import type { Beneficiary, Screen } from "../../../domain/types";
import { Avatar } from "../../../components/layout/Avatar";
import { Button } from "../../../components/ui/Button";
import { Card } from "../../../components/ui/Card";

export function BeneficiarySummary({
  beneficiaries,
  onNavigate,
}: {
  beneficiaries: Beneficiary[];
  onNavigate: (screen: Screen) => void;
}) {
  return (
    <section className="beneficiary-summary">
      <div className="section-heading">
        <div>
          <h2>Saved beneficiaries</h2>
          <p>Recipients available for transfers</p>
        </div>
        <Button
          variant="outline"
          size="small"
          onClick={() => onNavigate("beneficiaries")}
        >
          Manage beneficiaries
        </Button>
      </div>
      <div className="beneficiary-summary-list">
        {beneficiaries.slice(0, 3).map((beneficiary) => (
          <Card key={beneficiary.id} className="beneficiary-summary-card">
            <Avatar
              initials={beneficiary.name
                .split(/\s+/)
                .map((part: string) => part[0])
                .join("")
                .slice(0, 2)
                .toUpperCase()}
            />
            <div>
              <strong>{beneficiary.name}</strong>
              <span className="mono">•••• {beneficiary.account.slice(-4)}</span>
            </div>
          </Card>
        ))}
        {beneficiaries.length === 0 && (
          <p className="muted-cell">No saved beneficiaries.</p>
        )}
      </div>
    </section>
  );
}

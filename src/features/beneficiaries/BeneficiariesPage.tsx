import { Pencil, Plus, Search, Trash2, UserRound } from "lucide-react";
import { useState } from "react";
import type { SubmitEvent } from "react";
import type { Beneficiary } from "../../domain/types";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { FormField } from "../../components/ui/FormField";
import { IconButton } from "../../components/ui/IconButton";
import { Modal } from "../../components/ui/Modal";
import { TextInput } from "../../components/ui/TextInput";

type BeneficiaryValues = Omit<Beneficiary, "id">;

type BeneficiariesPageProps = {
  beneficiaries: Beneficiary[];
  onAdd: (beneficiary: BeneficiaryValues) => Promise<void>;
  onUpdate: (beneficiary: Beneficiary) => Promise<void>;
  onDelete: (beneficiary: Beneficiary) => Promise<void>;
  onSendFunds: (beneficiaryId: number) => void;
};

function BeneficiaryForm({
  initialValue,
  onSave,
  error,
  onCancel,
}: {
  initialValue: Beneficiary | null;
  onSave: (value: BeneficiaryValues) => Promise<void>;
  error: string;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initialValue?.name ?? "");
  const [account, setAccount] = useState(initialValue?.account ?? "");
  const [remarks, setRemarks] = useState(initialValue?.remarks ?? "");

  const submit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedName = name.trim();
    const trimmedAccount = account.trim();
    if (!trimmedName || !trimmedAccount) return;
    await onSave({
      name: trimmedName,
      account: trimmedAccount,
      remarks: remarks.trim(),
    });
  };

  return (
    <form onSubmit={submit} className="modal-form">
      <FormField label="Beneficiary name" htmlFor="beneficiary-name">
        <TextInput
          id="beneficiary-name"
          autoComplete="off"
          required
          maxLength={100}
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Full name or business"
        />
      </FormField>
      <FormField
        label="Destination account number"
        htmlFor="beneficiary-account"
      >
        <TextInput
          id="beneficiary-account"
          autoComplete="off"
          required
          maxLength={34}
          value={account}
          onChange={(event) => setAccount(event.target.value)}
          placeholder="0000 0000 0000"
        />
      </FormField>
      <FormField label="Remarks (optional)" htmlFor="beneficiary-remarks">
        <TextInput
          id="beneficiary-remarks"
          maxLength={100}
          value={remarks}
          onChange={(event) => setRemarks(event.target.value)}
          placeholder="e.g. Monthly rent"
        />
      </FormField>
      {error && (
        <p className="inline-error" role="alert">
          {error}
        </p>
      )}
      <div className="modal-actions">
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit">
          {initialValue ? "Save changes" : "Add beneficiary"}
        </Button>
      </div>
    </form>
  );
}

export function BeneficiariesPage({
  beneficiaries,
  onAdd,
  onUpdate,
  onDelete,
  onSendFunds,
}: BeneficiariesPageProps) {
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Beneficiary | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Beneficiary | null>(null);
  const [actionError, setActionError] = useState("");
  const normalizedQuery = query.trim().toLowerCase();
  const matchingBeneficiaries = beneficiaries.filter((beneficiary) =>
    `${beneficiary.name} ${beneficiary.account} ${beneficiary.remarks}`
      .toLowerCase()
      .includes(normalizedQuery),
  );

  const openAdd = () => {
    setEditing(null);
    setActionError("");
    setShowForm(true);
  };

  const openEdit = (beneficiary: Beneficiary) => {
    setEditing(beneficiary);
    setActionError("");
    setShowForm(true);
  };

  const save = async (value: BeneficiaryValues) => {
    try {
      if (editing) await onUpdate({ ...editing, ...value });
      else await onAdd(value);
      setShowForm(false);
      setEditing(null);
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : "The beneficiary could not be saved.",
      );
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await onDelete(deleteTarget);
      setDeleteTarget(null);
      setActionError("");
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : "The beneficiary could not be removed.",
      );
    }
  };

  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Beneficiary Details</h1>
          <p>View, add, edit, or remove saved recipients for fund transfers</p>
        </div>
        <Button onClick={openAdd}>
          <UserRound size={14} aria-hidden="true" /> Add beneficiary
        </Button>
      </div>
      <div className="beneficiary-toolbar">
        <label className="search-field" htmlFor="beneficiary-search">
          <Search size={15} aria-hidden="true" />
          <TextInput
            id="beneficiary-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by name or account..."
          />
        </label>
        <span aria-live="polite">
          {beneficiaries.length} saved beneficiaries
        </span>
      </div>
      <Card className="table-card beneficiary-table-wrap">
        {matchingBeneficiaries.length > 0 ? (
          <table className="data-table">
            <caption className="sr-only">Saved beneficiaries</caption>
            <thead>
              <tr>
                <th scope="col">Beneficiary name</th>
                <th scope="col">Destination account number</th>
                <th scope="col">Remarks</th>
                <th scope="col" className="align-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {matchingBeneficiaries.map((beneficiary) => (
                <tr key={beneficiary.id}>
                  <td>
                    <strong>{beneficiary.name}</strong>
                  </td>
                  <td className="mono">{beneficiary.account}</td>
                  <td className="muted-cell">{beneficiary.remarks || "—"}</td>
                  <td>
                    <div className="table-actions">
                      <Button
                        variant="soft"
                        size="small"
                        onClick={() => onSendFunds(beneficiary.id)}
                      >
                        Send funds
                      </Button>
                      <IconButton
                        label={`Edit ${beneficiary.name}`}
                        onClick={() => openEdit(beneficiary)}
                      >
                        <Pencil size={14} />
                      </IconButton>
                      <IconButton
                        className="danger-icon"
                        label={`Delete ${beneficiary.name}`}
                        onClick={() => setDeleteTarget(beneficiary)}
                      >
                        <Trash2 size={14} />
                      </IconButton>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <EmptyState
            title={
              beneficiaries.length === 0
                ? "No beneficiaries yet"
                : "No matching beneficiaries"
            }
            text={
              beneficiaries.length === 0
                ? "Add a recipient to get started with internal transfers."
                : "Try searching for a different name or account."
            }
            action={
              beneficiaries.length === 0 ? (
                <Button size="small" onClick={openAdd}>
                  <Plus size={14} aria-hidden="true" /> Add beneficiary
                </Button>
              ) : undefined
            }
          />
        )}
      </Card>

      {showForm && (
        <Modal
          title={editing ? "Edit beneficiary" : "Add beneficiary"}
          onClose={() => setShowForm(false)}
        >
          <BeneficiaryForm
            initialValue={editing}
            onSave={save}
            error={actionError}
            onCancel={() => setShowForm(false)}
          />
        </Modal>
      )}
      {deleteTarget && (
        <Modal
          title="Remove beneficiary?"
          onClose={() => setDeleteTarget(null)}
        >
          <p className="delete-copy">
            Remove <strong>{deleteTarget.name}</strong> from your saved
            beneficiaries? This won't affect previous transactions.
          </p>
          {actionError && (
            <p className="inline-error" role="alert">
              {actionError}
            </p>
          )}
          <div className="modal-actions">
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={confirmDelete}>
              <Trash2 size={14} aria-hidden="true" /> Remove beneficiary
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}

import type { ReactNode } from "react";

type FormFieldProps = {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  children: ReactNode;
};

export function FormField({ label, htmlFor, hint, error, children }: FormFieldProps) {
  const descriptionId = `${htmlFor}-description`;

  return (
    <div className={`field${error ? " field-invalid" : ""}`}>
      <label className="field-label" htmlFor={htmlFor}>{label}</label>
      {children}
      {error && <span className="field-error" id={descriptionId}>{error}</span>}
      {!error && hint && <span className="field-hint" id={descriptionId}>{hint}</span>}
    </div>
  );
}

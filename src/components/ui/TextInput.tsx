import type { InputHTMLAttributes } from "react";

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={["text-input", props.className].filter(Boolean).join(" ")} />;
}

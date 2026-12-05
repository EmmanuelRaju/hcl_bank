import type { ButtonHTMLAttributes, ReactNode } from "react";

type ButtonVariant = "primary" | "outline" | "teal" | "soft" | "danger" | "ghost";
type ButtonSize = "default" | "small";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  children: ReactNode;
};

const variantClass: Record<ButtonVariant, string> = {
  primary: "button-primary",
  outline: "button-outline",
  teal: "button-teal",
  soft: "button-soft",
  danger: "button-danger",
  ghost: "button-ghost",
};

export function Button({
  variant = "primary",
  size = "default",
  fullWidth = false,
  className = "",
  type = "button",
  children,
  ...props
}: ButtonProps) {
  const classes = [
    "button",
    variantClass[variant],
    size === "small" ? "button-small" : "",
    fullWidth ? "full-width" : "",
    className,
  ].filter(Boolean).join(" ");

  return <button className={classes} type={type} {...props}>{children}</button>;
}

import type { HTMLAttributes, ReactNode } from "react";

type CardProps = HTMLAttributes<HTMLElement> & {
  children: ReactNode;
  as?: "article" | "section" | "div" | "aside";
};

export function Card({ as: Element = "article", className = "", children, ...props }: CardProps) {
  return <Element className={["card", className].filter(Boolean).join(" ")} {...props}>{children}</Element>;
}

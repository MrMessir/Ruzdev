import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Link } from "../lib/router";
import { Spinner } from "./Icons";

type Variant = "primary" | "secondary" | "soft" | "ghost" | "danger";
type Size = "sm" | "md" | "lg" | "xl";

interface StyleProps {
  variant?: Variant;
  size?: Size;
  block?: boolean;
  className?: string;
}

const base =
  "inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-[background-color,border-color,color,transform] duration-150 select-none disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime-active";

const variants: Record<Variant, string> = {
  primary: "bg-lime-soft text-ink shadow-[0_0_28px_rgba(196,242,79,.28)] hover:bg-[#d6fa78] active:bg-lime-soft",
  secondary: "border border-[#363c38] bg-transparent text-bone hover:border-lime-active/60 hover:bg-raise",
  soft: "bg-gradient-to-b from-[#a8de42] to-[#84b82c] text-ink shadow-[0_0_24px_rgba(163,230,53,.18)] hover:brightness-110",
  ghost: "text-mist hover:bg-raise hover:text-bone",
  danger: "border border-danger/25 bg-graphite text-danger hover:border-danger/50 hover:bg-danger/10",
};

const sizes: Record<Size, string> = {
  sm: "h-9 px-3.5 text-sm",
  md: "h-10 px-4 text-sm",
  lg: "h-11 px-5 text-[15px]",
  xl: "h-[50px] px-7 text-base",
};

export function buttonClasses({ variant = "primary", size = "md", block = false, className = "" }: StyleProps): string {
  return [base, variants[variant], sizes[size], block ? "w-full" : "", className].join(" ");
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & StyleProps & { loading?: boolean };

export function Button({ variant, size, block, className, loading, disabled, children, type = "button", ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClasses({ variant, size, block, className })}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading && <Spinner />}
      {children}
    </button>
  );
}

export function LinkButton({
  to,
  variant,
  size,
  block,
  className,
  children,
}: StyleProps & { to: string; children: ReactNode }) {
  return (
    <Link to={to} className={buttonClasses({ variant, size, block, className })}>
      {children}
    </Link>
  );
}

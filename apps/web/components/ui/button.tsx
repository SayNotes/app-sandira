import * as React from "react";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "emerald";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-[var(--brand)] text-white border border-transparent hover:bg-[var(--brand-hover)] disabled:opacity-50",
  secondary:
    "bg-[var(--surface)] text-[var(--text)] border border-[var(--border)] hover:bg-[var(--surface-subtle)] hover:border-[var(--border-strong)] disabled:opacity-50",
  ghost:
    "bg-transparent text-[var(--text-muted)] border border-transparent hover:bg-[var(--surface-subtle)] hover:text-[var(--text)] disabled:opacity-45",
  danger:
    "bg-[var(--injected)] text-white border border-transparent hover:bg-red-700 disabled:opacity-50",
  emerald:
    "bg-[var(--matched)] text-white border border-transparent hover:bg-emerald-800 disabled:opacity-50",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-xs font-medium gap-1.5",
  md: "h-9 px-3.5 text-sm font-medium gap-2",
  lg: "h-11 px-5 text-sm font-semibold gap-2",
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className = "", variant = "primary", size = "md", type = "button", ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={`inline-flex cursor-pointer items-center justify-center rounded-[8px] transition-colors select-none disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
        {...props}
      />
    );
  },
);

Button.displayName = "Button";

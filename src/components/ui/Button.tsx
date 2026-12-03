"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "accent";
  size?: "sm" | "md" | "lg" | "icon";
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", type = "button", ...props }, ref) => {
    const variantStyles: Record<NonNullable<ButtonProps["variant"]>, string> = {
      primary:
        "bg-[var(--text-primary)] text-[var(--bg)] hover:opacity-90 active:scale-[0.99] border border-transparent",
      accent:
        "bg-[#3B6CC0] text-white hover:bg-[#315CA6] active:scale-[0.99] border border-transparent",
      secondary:
        "bg-[var(--surface-subtle)] text-[var(--text-primary)] border border-[var(--border-strong)] hover:bg-[var(--surface-elevated)] active:scale-[0.99]",
      ghost:
        "bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] border border-transparent",
      danger:
        "bg-[#C44247] text-white hover:bg-[#AA363B] active:scale-[0.99] border border-transparent",
    };

    const sizeStyles: Record<NonNullable<ButtonProps["size"]>, string> = {
      sm: "min-h-[44px] px-3.5 text-sm rounded-[12px]",
      md: "min-h-[44px] px-4.5 text-sm rounded-[14px]",
      lg: "min-h-[48px] px-6 text-base rounded-[16px]",
      icon: "h-11 w-11 rounded-[14px] p-0",
    };

    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          "inline-flex items-center justify-center gap-2 font-semibold transition-all duration-150 select-none disabled:opacity-45 disabled:pointer-events-none",
          variantStyles[variant],
          sizeStyles[size],
          className
        )}
        {...props}
      />
    );
  }
);

Button.displayName = "Button";

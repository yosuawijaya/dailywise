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
        "bg-[var(--lime)] text-[#161618] hover:bg-[#CCF524] active:scale-[0.97] border border-transparent font-bold shadow-[0_8px_20px_-8px_rgba(192,239,0,0.45)]",
      accent:
        "bg-[var(--accent)] text-white hover:bg-[#A173F5] active:scale-[0.97] border border-transparent font-semibold",
      secondary:
        "bg-[var(--surface-subtle)] text-[var(--text-primary)] border border-[var(--border-strong)] hover:bg-[var(--surface-elevated)] active:scale-[0.98]",
      ghost:
        "bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] active:scale-[0.98] border border-transparent",
      danger:
        "bg-[#E11D48] text-white hover:bg-[#BE123C] active:scale-[0.97] border border-transparent",
    };

    const sizeStyles: Record<NonNullable<ButtonProps["size"]>, string> = {
      sm: "min-h-[44px] px-4 text-sm rounded-full",
      md: "min-h-[44px] px-5 text-sm rounded-full",
      lg: "min-h-[48px] px-6 text-base rounded-full",
      icon: "h-11 w-11 rounded-full p-0",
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

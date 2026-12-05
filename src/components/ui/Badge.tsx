"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export type BadgeVariant = "neutral" | "lime" | "violet" | "success" | "warning" | "danger";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

const VARIANT_STYLES: Record<BadgeVariant, string> = {
  neutral: "bg-[var(--surface-subtle)] text-[var(--text-secondary)] border-[var(--border)]",
  lime: "bg-[var(--lime)] text-[#161618] border-transparent font-bold",
  violet: "bg-[var(--accent-soft)] text-[var(--accent-text)] border-[var(--accent)]/30",
  success: "bg-[var(--success-soft)] text-[var(--success-text)] border-[var(--success)]/30",
  warning: "bg-[var(--warning-soft)] text-[var(--warning-text)] border-[var(--warning)]/30",
  danger: "bg-[var(--danger-soft)] text-[var(--danger-text)] border-[var(--danger)]/30",
};

export function Badge({ className, variant = "neutral", ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold leading-tight whitespace-nowrap",
        VARIANT_STYLES[variant],
        className
      )}
      {...props}
    />
  );
}

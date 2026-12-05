"use client";

import * as React from "react";
import { AlertCircle, Loader2 } from "lucide-react";

interface LoadingStateProps {
  label?: string;
}

export function LoadingState({ label = "Loading your local budgets..." }: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="surface-card flex flex-col items-center justify-center py-14 px-6 text-center"
    >
      <Loader2 className="h-6 w-6 animate-spin text-[var(--lime)] mb-3" aria-hidden="true" />
      <p className="text-sm font-medium text-[var(--text-secondary)]">{label}</p>
    </div>
  );
}

interface EmptyStateProps {
  title: string;
  description: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
}

export function EmptyState({ title, description, action, icon }: EmptyStateProps) {
  return (
    <div className="surface-card flex flex-col items-center justify-center py-12 px-6 text-center">
      {icon && (
        <div className="mb-4 flex h-13 w-13 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent-text)]">
          {icon}
        </div>
      )}
      <h2 className="font-display text-lg font-bold tracking-tight text-[var(--text-primary)]">
        {title}
      </h2>
      <p className="mt-1.5 max-w-md text-sm text-[var(--text-secondary)]">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = "Something went wrong",
  message,
  onRetry,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="surface-card border-[var(--danger)]/40 bg-[var(--danger-soft)] p-5 flex items-start gap-3.5"
    >
      <AlertCircle className="h-5 w-5 shrink-0 text-[var(--danger-text)] mt-0.5" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <h2 className="text-sm font-semibold text-[var(--danger-text)]">{title}</h2>
        <p className="mt-1 text-sm text-[var(--text-primary)]">{message}</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="mt-2 inline-flex min-h-[44px] items-center text-sm font-semibold text-[var(--danger-text)] underline underline-offset-4"
          >
            Try again
          </button>
        )}
      </div>
    </div>
  );
}

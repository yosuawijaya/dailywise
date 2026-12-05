"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/Button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    console.error("Dailywise runtime error:", error);
  }, [error]);

  return (
    <div className="max-w-[540px] mx-auto py-12 px-4">
      <div className="surface-card p-8 text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[14px] bg-[var(--danger-soft)] text-[var(--danger-text)]">
          <AlertTriangle className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
          Something went wrong
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Your local financial records are safe in this browser. Try reloading this view.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
          <Button variant="primary" onClick={reset}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Try Again</span>
          </Button>
          <Link
            href="/"
            className="inline-flex items-center justify-center min-h-[44px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-4 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] transition-colors"
          >
            Back to Wallet
          </Link>
        </div>
      </div>
    </div>
  );
}

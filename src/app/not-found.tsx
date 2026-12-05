import Link from "next/link";
import { Wallet } from "lucide-react";

export default function NotFoundPage() {
  return (
    <div className="max-w-[540px] mx-auto py-12 px-4">
      <div className="surface-card p-8 text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[14px] bg-[var(--surface-subtle)] text-[var(--text-secondary)]">
          <Wallet className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">Page not found</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          The page you requested does not exist.
        </p>
        <div className="pt-2">
          <Link
            href="/"
            className="inline-flex items-center justify-center min-h-[44px] rounded-[14px] bg-[var(--text-primary)] text-[var(--bg)] px-5 text-sm font-semibold hover:opacity-90 transition-opacity"
          >
            Return to Wallet
          </Link>
        </div>
      </div>
    </div>
  );
}

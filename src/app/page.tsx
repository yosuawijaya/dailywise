"use client";

import * as React from "react";
import { Plus, RotateCcw, Trash2, Wallet } from "lucide-react";
import { useDailywiseData } from "@/hooks/useDailywiseData";
import { useToast } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/Button";
import { EmptyState, LoadingState } from "@/components/ui/States";
import { WalletStack } from "@/components/wallet/WalletStack";
import { WalletDetailModal } from "@/components/wallet/WalletDetailModal";
import { BudgetFormModal } from "@/components/budgets/BudgetFormModal";
import { TransactionFormModal } from "@/components/transactions/TransactionFormModal";
import { clearDemoData, hasDemoData, loadDemoData, resetDemoData } from "@/lib/demoData";
import type { TransactionType } from "@/types/domain";

export default function WalletHomePage() {
  const { showToast } = useToast();
  const {
    isLoading,
    budgets,
    activeBudgets,
    transactions,
    settings,
    calculationsById,
  } = useDailywiseData();

  const [selectedBudgetId, setSelectedBudgetId] = React.useState<string>("");
  const [openedWalletId, setOpenedWalletId] = React.useState<string | null>(null);
  const [newBudgetOpen, setNewBudgetOpen] = React.useState(false);
  const [quickTxOpen, setQuickTxOpen] = React.useState(false);
  const [quickTxType, setQuickTxType] = React.useState<TransactionType>("expense");
  const [demoBusy, setDemoBusy] = React.useState(false);

  // Support opening `/?demo=1` to immediately populate isolated presentation demo data
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("demo") === "1") {
      loadDemoData()
        .then(() => {
          setSelectedBudgetId("demo-wallet-personal");
          params.delete("demo");
          const cleanUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ""}`;
          window.history.replaceState({}, "", cleanUrl);
          showToast("Presentation demo data loaded");
        })
        .catch(() => {});
    }
  }, [showToast]);

  const demoActive = hasDemoData(budgets, transactions);

  const handleLoadDemo = async () => {
    setDemoBusy(true);
    try {
      await loadDemoData();
      setSelectedBudgetId("demo-wallet-personal");
      showToast("Presentation demo data loaded");
    } finally {
      setDemoBusy(false);
    }
  };

  const handleResetDemo = async () => {
    setDemoBusy(true);
    try {
      await resetDemoData();
      setSelectedBudgetId("demo-wallet-personal");
      showToast("Demo data reset");
    } finally {
      setDemoBusy(false);
    }
  };

  const handleClearDemo = async () => {
    setDemoBusy(true);
    try {
      await clearDemoData();
      setOpenedWalletId(null);
      setSelectedBudgetId("");
      showToast("Demo data removed. Your personal records are untouched.");
    } finally {
      setDemoBusy(false);
    }
  };

  if (isLoading) {
    return (
      <div className="max-w-[540px] mx-auto space-y-6">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Wallet</h1>
        <LoadingState label="Loading your personal wallet..." />
      </div>
    );
  }

  const selectedBudget =
    activeBudgets.find((b) => b.id === selectedBudgetId) ??
    activeBudgets.find((b) => b.isDefault) ??
    activeBudgets[0] ??
    null;

  const fmtPref = {
    numberFormat: settings.preferences.numberFormat,
    showDecimals: settings.preferences.showDecimals,
  };

  return (
    <div className="max-w-[540px] mx-auto space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
          Wallet
        </h1>
        {activeBudgets.length > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setNewBudgetOpen(true)}
            aria-label="Add wallet card"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add Card</span>
          </Button>
        )}
      </div>

      {demoActive && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-[var(--accent)]/35 bg-[var(--accent-soft)] px-3.5 py-2 text-xs"
        >
          <span className="font-semibold text-[var(--accent-text)]">
            Demo data active (sample presentation records)
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={demoBusy}
              onClick={handleResetDemo}
              className="inline-flex items-center gap-1 min-h-[44px] rounded-[8px] px-2.5 font-semibold text-[var(--text-primary)] hover:bg-white/60 transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
            <button
              type="button"
              disabled={demoBusy}
              onClick={handleClearDemo}
              className="inline-flex items-center gap-1 min-h-[44px] rounded-[8px] px-2.5 font-semibold text-[var(--danger-text)] hover:bg-white/60 transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Remove</span>
            </button>
          </div>
        </div>
      )}

      {activeBudgets.length === 0 ? (
        <EmptyState
          icon={<Wallet className="h-6 w-6" aria-hidden="true" />}
          title="Set up your personal wallet"
          description="Create your wallet card to track income, expenses, and safe daily spending privately on your device."
          action={
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 w-full max-w-xs mx-auto sm:max-w-none">
              <Button variant="primary" onClick={() => setNewBudgetOpen(true)} className="w-full sm:w-auto">
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Create Wallet Card</span>
              </Button>
              <Button variant="secondary" onClick={handleLoadDemo} disabled={demoBusy} className="w-full sm:w-auto">
                <span>Load Demo Data</span>
              </Button>
            </div>
          }
        />
      ) : (
        selectedBudget && (
          <div className="space-y-4">
            <WalletStack
              budgets={activeBudgets}
              calculationsById={calculationsById}
              selectedBudgetId={selectedBudget.id}
              onSelect={(id) => setSelectedBudgetId(id)}
              onOpen={(id) => setOpenedWalletId(id)}
              fmtPref={fmtPref}
            />

            <div className="grid grid-cols-2 gap-2.5">
              <Button
                variant="primary"
                size="md"
                className="w-full min-h-[48px] px-3.5 whitespace-nowrap"
                onClick={() => {
                  setQuickTxType("expense");
                  setQuickTxOpen(true);
                }}
              >
                <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Add Expense</span>
              </Button>
              <Button
                variant="secondary"
                size="md"
                className="w-full min-h-[48px] px-3.5 whitespace-nowrap"
                onClick={() => {
                  setQuickTxType("income");
                  setQuickTxOpen(true);
                }}
              >
                <Plus className="h-4 w-4 shrink-0 text-[var(--success-text)]" aria-hidden="true" />
                <span>Add Income</span>
              </Button>
            </div>
          </div>
        )
      )}

      <WalletDetailModal
        budgetId={openedWalletId}
        onClose={() => setOpenedWalletId(null)}
      />

      <BudgetFormModal
        open={newBudgetOpen}
        onClose={() => setNewBudgetOpen(false)}
        defaultCurrency={settings.defaultCurrency}
        defaultReservePercentage={settings.defaultReservePercentage}
        onSaved={(id) => setSelectedBudgetId(id)}
      />

      <TransactionFormModal
        open={quickTxOpen}
        onClose={() => setQuickTxOpen(false)}
        budgets={budgets}
        defaultBudgetId={selectedBudget?.id}
        defaultType={quickTxType}
      />
    </div>
  );
}

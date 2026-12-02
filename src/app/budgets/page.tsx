"use client";

import * as React from "react";
import Link from "next/link";
import {
  Archive,
  ArchiveRestore,
  ArrowRight,
  Check,
  Pencil,
  Plus,
  Trash2,
  Wallet,
} from "lucide-react";
import { useDailywiseData } from "@/hooks/useDailywiseData";
import {
  archiveBudget,
  deleteBudgetCascade,
  restoreBudget,
  setDefaultBudget,
} from "@/lib/db";
import { formatMoney } from "@/lib/currency";
import { formatShortDate } from "@/lib/date";
import { resolveCardTheme } from "@/lib/cardThemes";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { EmptyState, LoadingState } from "@/components/ui/States";
import { BudgetFormModal } from "@/components/budgets/BudgetFormModal";
import { useToast } from "@/components/providers/AppProviders";
import type { Budget } from "@/types/domain";
import { cn } from "@/lib/utils";

export default function BudgetsPage() {
  const { isLoading, activeBudgets, archivedBudgets, calculationsById, settings } =
    useDailywiseData();
  const { showToast } = useToast();

  const [tab, setTab] = React.useState<"active" | "archived">("active");
  const [formOpen, setFormOpen] = React.useState(false);
  const [editingBudget, setEditingBudget] = React.useState<Budget | null>(null);
  const [deletingBudget, setDeletingBudget] = React.useState<Budget | null>(null);
  const [isDeleting, setIsDeleting] = React.useState(false);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">My Budgets</h1>
        <LoadingState label="Loading your budgets..." />
      </div>
    );
  }

  const displayed = tab === "active" ? activeBudgets : archivedBudgets;
  const fmtPref = {
    numberFormat: settings.preferences.numberFormat,
    showDecimals: settings.preferences.showDecimals,
  };

  const handleArchive = async (budget: Budget) => {
    await archiveBudget(budget.id);
    showToast(`Archived "${budget.name}"`);
  };

  const handleRestore = async (budget: Budget) => {
    await restoreBudget(budget.id);
    showToast(`Restored "${budget.name}" to active budgets`);
  };

  const handleSetDefault = async (budget: Budget) => {
    await setDefaultBudget(budget.id);
    showToast(`"${budget.name}" is now your default budget`);
  };

  const handleConfirmDelete = async () => {
    if (!deletingBudget) return;
    setIsDeleting(true);
    try {
      await deleteBudgetCascade(deletingBudget.id);
      showToast(`Deleted "${deletingBudget.name}" and its associated records`);
      setDeletingBudget(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            My Budgets
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Manage independent budgets with separate currencies, schedules, and reserves.
          </p>
        </div>

        {(activeBudgets.length > 0 || tab === "archived") && (
          <Button
            variant="primary"
            onClick={() => {
              setEditingBudget(null);
              setFormOpen(true);
            }}
            className="md:hidden"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>New Budget</span>
          </Button>
        )}
      </div>

      <div className="flex items-center gap-2" role="tablist" aria-label="Budget status filter">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "active"}
          onClick={() => setTab("active")}
          className={cn(
            "min-h-[44px] rounded-[12px] px-4 text-sm font-semibold border transition-colors",
            tab === "active"
              ? "bg-[var(--text-primary)] text-[var(--surface)] border-transparent"
              : "bg-[var(--surface)] text-[var(--text-secondary)] border-[var(--border)] hover:bg-[var(--surface-subtle)]"
          )}
        >
          Active ({activeBudgets.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "archived"}
          onClick={() => setTab("archived")}
          className={cn(
            "min-h-[44px] rounded-[12px] px-4 text-sm font-semibold border transition-colors",
            tab === "archived"
              ? "bg-[var(--text-primary)] text-[var(--surface)] border-transparent"
              : "bg-[var(--surface)] text-[var(--text-secondary)] border-[var(--border)] hover:bg-[var(--surface-subtle)]"
          )}
        >
          Archived ({archivedBudgets.length})
        </button>
      </div>

      {displayed.length === 0 ? (
        tab === "active" ? (
          <EmptyState
            icon={<Wallet className="h-6 w-6" aria-hidden="true" />}
            title="No active budgets"
            description="Create an independent budget for school, weekly spending, travel, or monthly bills."
            action={
              <Button
                variant="primary"
                onClick={() => {
                  setEditingBudget(null);
                  setFormOpen(true);
                }}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Create Budget</span>
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={<Archive className="h-6 w-6" aria-hidden="true" />}
            title="No archived budgets"
            description="Archived budgets are excluded from active dashboard totals and can be restored at any time."
          />
        )
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {displayed.map((budget, idx) => {
            const calc = calculationsById[budget.id];
            const cardTheme = resolveCardTheme(budget, idx);
            return (
              <article
                key={budget.id}
                className={cn(
                  "p-5 flex flex-col justify-between gap-5 transition-colors",
                  budget.isDefault && budget.status === "active"
                    ? "surface-card-elevated border-[var(--accent)]/50"
                    : "surface-card hover:border-[var(--border-strong)]"
                )}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          aria-hidden="true"
                          style={{ background: cardTheme.background }}
                          className="h-3.5 w-5 shrink-0 rounded-[4px] border border-black/10"
                        />
                        <h2 className="text-lg font-bold text-[var(--text-primary)] truncate">
                          {budget.name}
                        </h2>
                        {budget.isDefault && budget.status === "active" && (
                          <span className="inline-flex items-center gap-1 rounded-[8px] bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-text)]">
                            Default
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-[var(--text-secondary)]">
                        {formatShortDate(budget.startDate)} to {formatShortDate(budget.endDate)} ·{" "}
                        {budget.currency} · {budget.reservePercentage}% reserve
                      </p>
                      {budget.description && (
                        <p className="mt-1.5 text-xs text-[var(--text-secondary)] line-clamp-2">
                          {budget.description}
                        </p>
                      )}
                    </div>

                    <Link
                      href={`/budgets/${budget.id}`}
                      className="inline-flex items-center gap-1 min-h-[44px] shrink-0 rounded-[11px] bg-[var(--surface-subtle)] px-3.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--border)] transition-colors"
                    >
                      <span>Open</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>

                  {calc && (
                    <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      <div className="rounded-[14px] bg-[var(--surface-subtle)] p-3">
                        <p className="text-[11px] font-medium text-[var(--text-secondary)]">
                          Safe / day
                        </p>
                        <p className="mt-0.5 text-base font-bold tabular-nums text-[var(--text-primary)] truncate">
                          {formatMoney(calc.safeDailyBudget, budget.currency, {
                            showDecimals: false,
                          })}
                        </p>
                      </div>
                      <div className="rounded-[14px] bg-[var(--surface-subtle)] p-3">
                        <p className="text-[11px] font-medium text-[var(--text-secondary)]">
                          Current bal.
                        </p>
                        <p className="mt-0.5 text-base font-bold tabular-nums text-[var(--text-primary)] truncate">
                          {formatMoney(calc.currentBalance, budget.currency, fmtPref)}
                        </p>
                      </div>
                      <div className="rounded-[14px] bg-[var(--surface-subtle)] p-3 col-span-2 sm:col-span-1">
                        <p className="text-[11px] font-medium text-[var(--text-secondary)]">
                          Days left
                        </p>
                        <p className="mt-0.5 text-base font-bold tabular-nums text-[var(--text-primary)]">
                          {calc.remainingSpendingDays}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--border)]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setEditingBudget(budget);
                        setFormOpen(true);
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Edit</span>
                    </Button>

                    {budget.status === "active" && !budget.isDefault && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleSetDefault(budget)}
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Set Default</span>
                      </Button>
                    )}

                    {budget.status === "active" ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleArchive(budget)}
                      >
                        <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Archive</span>
                      </Button>
                    ) : (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleRestore(budget)}
                      >
                        <ArchiveRestore className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Restore</span>
                      </Button>
                    )}
                  </div>

                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setDeletingBudget(budget)}
                    className="text-[var(--danger-text)] hover:text-[var(--danger-text)] hover:bg-[var(--danger-soft)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Delete</span>
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Budget Modal */}
      <BudgetFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingBudget(null);
        }}
        editingBudget={editingBudget}
        defaultCurrency={settings.defaultCurrency}
        defaultReservePercentage={settings.defaultReservePercentage}
      />

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deletingBudget)}
        onClose={() => setDeletingBudget(null)}
        title="Delete Budget"
        description="This action permanently removes this budget and all of its planned expenses and transactions."
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--text-primary)]">
            Are you sure you want to permanently delete{" "}
            <strong>{deletingBudget?.name}</strong>? Consider archiving it instead if you want to keep its history.
          </p>
          <div className="flex items-center justify-end gap-2.5 pt-2">
            <Button
              variant="secondary"
              onClick={() => setDeletingBudget(null)}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={handleConfirmDelete}
              disabled={isDeleting}
            >
              {isDeleting ? "Deleting..." : "Delete Permanently"}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

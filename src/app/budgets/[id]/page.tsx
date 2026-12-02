"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Pencil,
  Plus,
  Receipt,
  Shield,
  Trash2,
} from "lucide-react";
import { useDailywiseData } from "@/hooks/useDailywiseData";
import { deleteExpense, deleteTransaction } from "@/lib/db";
import { formatMoney } from "@/lib/currency";
import { WEEKDAY_LABELS, formatDisplayDate, formatShortDate } from "@/lib/date";
import { getRemainingOccurrences } from "@/features/calculations/engine";
import { Button } from "@/components/ui/Button";
import { EmptyState, LoadingState } from "@/components/ui/States";
import { WalletCard } from "@/components/wallet/WalletCard";
import { CalculationBreakdown } from "@/components/dashboard/CalculationBreakdown";
import { BudgetFormModal } from "@/components/budgets/BudgetFormModal";
import { ExpenseFormModal } from "@/components/expenses/ExpenseFormModal";
import { RecordActualModal } from "@/components/expenses/RecordActualModal";
import { TransactionFormModal } from "@/components/transactions/TransactionFormModal";
import { useToast } from "@/components/providers/AppProviders";
import type { Expense, ScenarioKey, Transaction } from "@/types/domain";
import { cn } from "@/lib/utils";

const SCENARIO_CARDS: {
  key: ScenarioKey;
  title: string;
  subtitle: string;
  tag: string;
}[] = [
  {
    key: "low",
    title: "Low Scenario",
    subtitle: "Minimum estimated expenses",
    tag: "Optimistic",
  },
  {
    key: "medium",
    title: "Expected Scenario",
    subtitle: "Expected estimated expenses",
    tag: "Balanced",
  },
  {
    key: "high",
    title: "High Scenario",
    subtitle: "Maximum estimated expenses",
    tag: "Safe",
  },
];

export default function BudgetDetailPage() {
  return (
    <React.Suspense
      fallback={
        <div className="max-w-[720px] mx-auto space-y-6">
          <LoadingState label="Loading wallet..." />
        </div>
      }
    >
      <BudgetDetailContent />
    </React.Suspense>
  );
}

function BudgetDetailContent() {
  const params = useParams<{ id: string }>();
  const budgetId = params?.id ?? "";
  const { showToast } = useToast();

  const {
    isLoading,
    budgets,
    budgetsById,
    expenses,
    transactions,
    settings,
    calculationsById,
  } = useDailywiseData();

  const [editBudgetOpen, setEditBudgetOpen] = React.useState(false);
  const [expenseModalOpen, setExpenseModalOpen] = React.useState(false);
  const [editingExpense, setEditingExpense] = React.useState<Expense | null>(null);
  const [recordingExpense, setRecordingExpense] = React.useState<Expense | null>(null);
  const [txModalOpen, setTxModalOpen] = React.useState(false);
  const [editingTx, setEditingTx] = React.useState<Transaction | null>(null);

  const [plannedOpen, setPlannedOpen] = React.useState(false);
  const [scenariosOpen, setScenariosOpen] = React.useState(false);

  if (isLoading) {
    return (
      <div className="max-w-[720px] mx-auto space-y-6">
        <LoadingState label="Loading wallet..." />
      </div>
    );
  }

  const budget = budgetsById[budgetId];
  const calc = calculationsById[budgetId];

  if (!budget || !calc) {
    return (
      <div className="max-w-[720px] mx-auto space-y-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 min-h-[44px] text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Wallet</span>
        </Link>
        <EmptyState
          title="Budget not found"
          description="This budget may have been deleted or does not exist in local storage."
          action={
            <Link
              href="/"
              className="inline-flex items-center justify-center min-h-[44px] rounded-[14px] bg-[var(--text-primary)] text-[var(--surface)] px-5 text-sm font-semibold"
            >
              Return to Wallet
            </Link>
          }
        />
      </div>
    );
  }

  const budgetExpenses = expenses
    .filter((e) => e.budgetId === budget.id)
    .sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate));
  const pendingPlannedCount = budgetExpenses.filter((e) => getRemainingOccurrences(e) > 0).length;
  const fixedCount = budgetExpenses.filter((e) => e.type === "fixed").length;
  const estimatedCount = budgetExpenses.filter((e) => e.type === "estimated").length;

  const budgetTransactions = transactions.filter((t) => t.budgetId === budget.id);

  const fmtPref = {
    numberFormat: settings.preferences.numberFormat,
    showDecimals: settings.preferences.showDecimals,
  };
  const fmt = (minor: number) => formatMoney(minor, budget.currency, fmtPref);

  const handleDeleteExpense = async (exp: Expense) => {
    await deleteExpense(exp.id);
    showToast(`Removed planned expense "${exp.name}"`);
  };

  const handleDeleteTx = async (tx: Transaction) => {
    await deleteTransaction(tx.id);
    showToast(`Deleted "${tx.description}"`);
  };

  return (
    <div className="max-w-[720px] mx-auto space-y-6">
      {/* Top action bar: Back to Wallet + prominent Add Expense */}
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 min-h-[44px] text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Wallet</span>
        </Link>

        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setEditBudgetOpen(true)}
            aria-label={`Edit ${budget.name}`}
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
            <span>Edit</span>
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              setEditingTx(null);
              setTxModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add Expense</span>
          </Button>
        </div>
      </div>

      {/* Opened Wallet Card + Essential 3-Metric Summary */}
      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        className="space-y-3"
      >
        <h1 className="sr-only">{budget.name} Wallet</h1>
        <WalletCard
          budget={budget}
          calc={calc}
          variant="detail"
          isFront
          fmtPref={fmtPref}
        />

        <div className="surface-card grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border)]">
          <div className="p-3.5 sm:p-4">
            <p className="text-[11px] font-medium text-[var(--text-secondary)]">
              Available Balance
            </p>
            <p className="mt-1 text-sm sm:text-lg font-bold tabular-nums text-[var(--text-primary)] truncate">
              {fmt(calc.currentBalance)}
            </p>
          </div>
          <div className="p-3.5 sm:p-4">
            <p className="text-[11px] font-medium text-[var(--text-secondary)]">
              Total Spent
            </p>
            <p className="mt-1 text-sm sm:text-lg font-bold tabular-nums text-[var(--text-primary)] truncate">
              {fmt(calc.actualExpenses)}
            </p>
          </div>
          <div className="p-3.5 sm:p-4">
            <p className="text-[11px] font-medium text-[var(--text-secondary)]">
              Safe Daily
            </p>
            <p className="mt-1 text-sm sm:text-lg font-bold tabular-nums text-[var(--accent-text)] truncate">
              {formatMoney(calc.safeDailyBudget, budget.currency, {
                numberFormat: settings.preferences.numberFormat,
                showDecimals: false,
              })}
              <span className="text-xs font-medium text-[var(--text-secondary)]"> / day</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {formatDisplayDate(budget.startDate)} to {formatDisplayDate(budget.endDate)}
            </span>
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <span>
              {calc.remainingSpendingDays}{" "}
              {calc.remainingSpendingDays === 1 ? "active day" : "active days"} left
            </span>
            <span>·</span>
            <span>{budget.activeDays.map((d) => WEEKDAY_LABELS[d].short).join(", ")}</span>
            {budget.status === "archived" && (
              <span className="rounded-[7px] bg-[var(--warning-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--warning-text)]">
                Archived
              </span>
            )}
          </div>
        </div>
      </motion.div>

      {/* Over-budget alert */}
      {calc.scenarios.high.isOverBudget && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-[16px] border border-[var(--danger)]/40 bg-[var(--danger-soft)] p-4 text-sm"
        >
          <AlertTriangle
            className="h-5 w-5 shrink-0 text-[var(--danger-text)] mt-0.5"
            aria-hidden="true"
          />
          <div>
            <p className="font-semibold text-[var(--danger-text)]">
              High scenario obligations exceed balance by {fmt(calc.scenarios.high.deficitAmount)}
            </p>
            <p className="mt-0.5 text-xs text-[var(--text-primary)]">
              Safe daily spending is 0 until planned expenses are lowered or budget funds increase.
            </p>
          </div>
        </div>
      )}

      {/* Primary Content: Complete Expense List */}
      <section aria-label="Budget expenses" className="surface-card overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Expenses ({budgetTransactions.length})
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              All recorded spending for {budget.name}
            </p>
          </div>
          {budgetTransactions.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setEditingTx(null);
                setTxModalOpen(true);
              }}
            >
              <Receipt className="h-4 w-4" aria-hidden="true" />
              <span>Add</span>
            </Button>
          )}
        </div>

        {budgetTransactions.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm font-medium text-[var(--text-primary)]">
              No expenses recorded yet
            </p>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Tap Add Expense above to record your first spending for this wallet.
            </p>
            <Button
              variant="secondary"
              size="sm"
              className="mt-4"
              onClick={() => {
                setEditingTx(null);
                setTxModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Expense</span>
            </Button>
          </div>
        ) : (
          <ul className="divide-y divide-[var(--border)]">
            {budgetTransactions.map((tx) => (
              <li
                key={tx.id}
                className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[var(--surface-subtle)]/50 transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                      {tx.description}
                    </p>
                    {tx.type === "reserve_usage" && (
                      <span className="inline-flex items-center gap-0.5 rounded-[7px] bg-[var(--warning-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--warning-text)]">
                        <Shield className="h-3 w-3" aria-hidden="true" />
                        Reserve
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                    {formatShortDate(tx.date)} · {tx.category}
                  </p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <span className="text-sm font-bold tabular-nums text-[var(--text-primary)] mr-1.5">
                    -{fmt(tx.amount)}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => {
                      setEditingTx(tx);
                      setTxModalOpen(true);
                    }}
                    aria-label={`Edit ${tx.description}`}
                  >
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleDeleteTx(tx)}
                    aria-label={`Delete ${tx.description}`}
                    className="text-[var(--danger-text)] hover:text-[var(--danger-text)] hover:bg-[var(--danger-soft)]"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Collapsible Secondary 1: Upcoming Planned Expenses (Fixed & Estimated) */}
      <section aria-label="Upcoming planned expenses" className="surface-card overflow-hidden">
        <button
          type="button"
          onClick={() => setPlannedOpen((v) => !v)}
          aria-expanded={plannedOpen}
          className="w-full min-h-[56px] px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[var(--surface-subtle)]/50 transition-colors"
        >
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-semibold text-[var(--text-primary)]">
              Upcoming Planned Expenses ({budgetExpenses.length})
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              {pendingPlannedCount} pending · {fixedCount} fixed · {estimatedCount} estimated
            </p>
          </div>
          <ChevronDown
            className={cn(
              "h-4 w-4 shrink-0 text-[var(--text-secondary)] transition-transform duration-200",
              plannedOpen && "rotate-180"
            )}
            aria-hidden="true"
          />
        </button>

        <AnimatePresence initial={false}>
          {plannedOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden border-t border-[var(--border)]"
            >
              <div className="p-5 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs text-[var(--text-secondary)]">
                    Fixed bills and estimated ranges reserved automatically before calculating safe daily spending.
                  </p>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setEditingExpense(null);
                      setExpenseModalOpen(true);
                    }}
                    className="shrink-0"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>Add Planned</span>
                  </Button>
                </div>

                {budgetExpenses.length === 0 ? (
                  <p className="rounded-[14px] bg-[var(--surface-subtle)] p-5 text-center text-xs text-[var(--text-secondary)]">
                    No planned fixed or estimated expenses yet.
                  </p>
                ) : (
                  <ul className="divide-y divide-[var(--border)]">
                    {budgetExpenses.map((exp) => {
                      const remainingOcc = getRemainingOccurrences(exp);
                      const isDone = remainingOcc === 0;
                      return (
                        <li
                          key={exp.id}
                          className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                                {exp.name}
                              </h3>
                              <span
                                className={cn(
                                  "rounded-[7px] px-2 py-0.5 text-[11px] font-semibold",
                                  exp.type === "estimated"
                                    ? "bg-[var(--accent-soft)] text-[var(--accent-text)]"
                                    : "bg-[var(--surface-subtle)] text-[var(--text-secondary)]"
                                )}
                              >
                                {exp.type === "estimated" ? "Estimated" : "Fixed"}
                              </span>
                              <span
                                className={cn(
                                  "rounded-[7px] px-2 py-0.5 text-[11px] font-semibold",
                                  isDone
                                    ? "bg-[var(--success-soft)] text-[var(--success-text)]"
                                    : exp.status === "partial"
                                      ? "bg-[var(--warning-soft)] text-[var(--warning-text)]"
                                      : "bg-[var(--surface-subtle)] text-[var(--text-secondary)]"
                                )}
                              >
                                {exp.status === "paid"
                                  ? "Paid"
                                  : exp.status === "completed"
                                    ? "Completed"
                                    : exp.status === "partial"
                                      ? `${exp.completedOccurrences}/${exp.totalOccurrences} recorded`
                                      : "Pending"}
                              </span>
                            </div>

                            <p className="text-xs text-[var(--text-secondary)] tabular-nums">
                              {exp.type === "fixed"
                                ? `${fmt(exp.fixedAmount)} per time`
                                : `Min ${fmt(exp.minimumAmount)} · Exp ${fmt(exp.expectedAmount)} · Max ${fmt(exp.maximumAmount)}`}
                              {` · Due ${formatShortDate(exp.nextDueDate)}`}
                              {exp.actualAmount > 0 && ` · Actual ${fmt(exp.actualAmount)}`}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {!isDone && (
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => setRecordingExpense(exp)}
                              >
                                <CheckCircle2
                                  className="h-4 w-4 text-[var(--success-text)]"
                                  aria-hidden="true"
                                />
                                <span>Record Actual</span>
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => {
                                setEditingExpense(exp);
                                setExpenseModalOpen(true);
                              }}
                              aria-label={`Edit ${exp.name}`}
                            >
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDeleteExpense(exp)}
                              aria-label={`Delete ${exp.name}`}
                              className="text-[var(--danger-text)] hover:text-[var(--danger-text)] hover:bg-[var(--danger-soft)]"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </Button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* Collapsible Secondary 2: Scenarios (Low / Expected / High) & Emergency Reserve */}
      <section aria-label="Scenarios and emergency reserve" className="surface-card overflow-hidden">
        <button
          type="button"
          onClick={() => setScenariosOpen((v) => !v)}
          aria-expanded={scenariosOpen}
          className="w-full min-h-[56px] px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[var(--surface-subtle)]/50 transition-colors"
        >
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-semibold text-[var(--text-primary)]">
              Scenarios & Emergency Reserve
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5 tabular-nums">
              Low · Expected · High · {calc.reservePercentage}% reserve (
              {fmt(calc.scenarios.high.reserveAmount)})
            </p>
          </div>
          <ChevronDown
            className={cn(
              "h-4 w-4 shrink-0 text-[var(--text-secondary)] transition-transform duration-200",
              scenariosOpen && "rotate-180"
            )}
            aria-hidden="true"
          />
        </button>

        <AnimatePresence initial={false}>
          {scenariosOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden border-t border-[var(--border)]"
            >
              <div className="p-5 space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {SCENARIO_CARDS.map((card) => {
                    const sc = calc.scenarios[card.key];
                    const isPrimary = card.key === "high";
                    return (
                      <div
                        key={card.key}
                        className={cn(
                          "rounded-[16px] p-4 border",
                          isPrimary
                            ? "bg-[var(--surface-subtle)] border-[var(--accent)]"
                            : "bg-[var(--surface)] border-[var(--border)]"
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-xs font-bold text-[var(--text-primary)]">
                            {card.title}
                          </h3>
                          <span
                            className={cn(
                              "rounded-[7px] px-2 py-0.5 text-[11px] font-semibold",
                              isPrimary
                                ? "bg-[var(--accent-soft)] text-[var(--accent-text)]"
                                : "bg-[var(--surface-subtle)] text-[var(--text-secondary)]"
                            )}
                          >
                            {card.tag}
                          </span>
                        </div>
                        <p className="mt-3 text-xl font-bold tabular-nums text-[var(--text-primary)]">
                          {formatMoney(sc.dailyAllowance, budget.currency, { showDecimals: false })}
                          <span className="ml-1 text-xs font-medium text-[var(--text-secondary)]">
                            / day
                          </span>
                        </p>
                        <dl className="mt-3 pt-2.5 border-t border-[var(--border)] space-y-1 text-xs tabular-nums">
                          <div className="flex justify-between">
                            <dt className="text-[var(--text-secondary)]">Est. left</dt>
                            <dd className="font-medium text-[var(--text-primary)]">
                              {fmt(sc.remainingEstimatedExpenses)}
                            </dd>
                          </div>
                          <div className="flex justify-between">
                            <dt className="text-[var(--text-secondary)]">
                              Reserve ({calc.reservePercentage}%)
                            </dt>
                            <dd className="font-medium text-[var(--success-text)]">
                              {fmt(sc.reserveAmount)}
                            </dd>
                          </div>
                          <div className="flex justify-between">
                            <dt className="text-[var(--text-secondary)]">Spendable</dt>
                            <dd className="font-semibold text-[var(--text-primary)]">
                              {fmt(sc.spendableAmount)}
                            </dd>
                          </div>
                        </dl>
                      </div>
                    );
                  })}
                </div>

                <CalculationBreakdown
                  calc={calc}
                  budgetName={budget.name}
                  showDecimals={settings.preferences.showDecimals}
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      <BudgetFormModal
        open={editBudgetOpen}
        onClose={() => setEditBudgetOpen(false)}
        editingBudget={budget}
      />

      <ExpenseFormModal
        open={expenseModalOpen}
        onClose={() => {
          setExpenseModalOpen(false);
          setEditingExpense(null);
        }}
        budget={budget}
        editingExpense={editingExpense}
      />

      <RecordActualModal
        open={Boolean(recordingExpense)}
        onClose={() => setRecordingExpense(null)}
        budget={budget}
        expense={recordingExpense}
      />

      <TransactionFormModal
        open={txModalOpen}
        onClose={() => {
          setTxModalOpen(false);
          setEditingTx(null);
        }}
        budgets={budgets}
        defaultBudgetId={budget.id}
        editingTransaction={editingTx}
      />
    </div>
  );
}

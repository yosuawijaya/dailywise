"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  Archive,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  DollarSign,
  FileText,
  Pencil,
  Plus,
  Shield,
  Trash2,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { WalletCard } from "@/components/wallet/WalletCard";
import { TransferModal } from "@/components/wallet/TransferModal";
import { CalculationBreakdown } from "@/components/dashboard/CalculationBreakdown";
import { BudgetFormModal } from "@/components/budgets/BudgetFormModal";
import { ExpenseFormModal } from "@/components/expenses/ExpenseFormModal";
import { RecordActualModal } from "@/components/expenses/RecordActualModal";
import { TransactionFormModal } from "@/components/transactions/TransactionFormModal";
import { MonthlyReportModal } from "@/components/reports/MonthlyReportModal";
import { useDailywiseData } from "@/hooks/useDailywiseData";
import { useToast } from "@/components/providers/AppProviders";
import {
  archiveBudget,
  deleteBudgetCascade,
  deleteExpense,
  deleteTransaction,
  deleteTransfer,
} from "@/lib/db";
import { formatMoney } from "@/lib/currency";
import { formatShortDate, getTodayISO } from "@/lib/date";
import { getRemainingOccurrences } from "@/features/calculations/engine";
import type {
  Expense,
  ScenarioKey,
  Transaction,
  TransactionCategory,
  TransactionType,
  Transfer,
} from "@/types/domain";
import { cn } from "@/lib/utils";

type PeriodPreset = "all" | "this_month" | "last_month" | "this_year" | "custom";

interface WalletDetailModalProps {
  budgetId: string | null;
  onClose: () => void;
}

const SCENARIO_CARDS: { key: ScenarioKey; title: string; tag: string }[] = [
  { key: "low", title: "Low", tag: "Optimistic" },
  { key: "medium", title: "Expected", tag: "Balanced" },
  { key: "high", title: "High", tag: "Safe" },
];

function getMonthRange(offsetMonths: number, todayISO: string): { from: string; to: string } {
  const [y, m] = todayISO.split("-").map(Number);
  const start = new Date(Date.UTC(y, m - 1 + offsetMonths, 1));
  const end = new Date(Date.UTC(y, m + offsetMonths, 0));
  const iso = (d: Date) =>
    `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(
      d.getUTCDate()
    ).padStart(2, "0")}`;
  return { from: iso(start), to: iso(end) };
}

export function WalletDetailModal({ budgetId, onClose }: WalletDetailModalProps) {
  const { showToast } = useToast();
  const { budgets, budgetsById, expenses, transactions, transfers, settings, calculationsById } =
    useDailywiseData();

  const [period, setPeriod] = React.useState<PeriodPreset>("all");
  const [customFrom, setCustomFrom] = React.useState("");
  const [customTo, setCustomTo] = React.useState("");

  const [txModalOpen, setTxModalOpen] = React.useState(false);
  const [txDefaultType, setTxDefaultType] = React.useState<TransactionType>("expense");
  const [editingTx, setEditingTx] = React.useState<Transaction | null>(null);
  const [transferOpen, setTransferOpen] = React.useState(false);

  const [editBudgetOpen, setEditBudgetOpen] = React.useState(false);
  const [expenseModalOpen, setExpenseModalOpen] = React.useState(false);
  const [editingExpense, setEditingExpense] = React.useState<Expense | null>(null);
  const [recordingExpense, setRecordingExpense] = React.useState<Expense | null>(null);

  const [plannedOpen, setPlannedOpen] = React.useState(false);
  const [planningOpen, setPlanningOpen] = React.useState(false);
  const [reportModalOpen, setReportModalOpen] = React.useState(false);
  const [lastActiveId, setLastActiveId] = React.useState<string | null>(budgetId);

  if (budgetId && budgetId !== lastActiveId) {
    setLastActiveId(budgetId);
  }

  const displayId = budgetId ?? lastActiveId;
  const budget = displayId ? budgetsById[displayId] : undefined;
  const calc = displayId ? calculationsById[displayId] : undefined;

  const today = getTodayISO();

  const allBudgetTxs = React.useMemo(
    () => (budget ? transactions.filter((t) => t.budgetId === budget.id) : []),
    [transactions, budget]
  );

  const allBudgetTransfers = React.useMemo(
    () =>
      budget
        ? transfers.filter(
            (tr) => tr.fromBudgetId === budget.id || tr.toBudgetId === budget.id
          )
        : [],
    [transfers, budget]
  );

  const filteredTransfers = React.useMemo(() => {
    if (period === "all") return allBudgetTransfers;
    if (period === "this_month") {
      const { from, to } = getMonthRange(0, today);
      return allBudgetTransfers.filter((tr) => tr.date >= from && tr.date <= to);
    }
    if (period === "last_month") {
      const { from, to } = getMonthRange(-1, today);
      return allBudgetTransfers.filter((tr) => tr.date >= from && tr.date <= to);
    }
    if (period === "this_year") {
      const yearPrefix = today.slice(0, 4);
      return allBudgetTransfers.filter((tr) => tr.date.startsWith(yearPrefix));
    }
    return allBudgetTransfers.filter((tr) => {
      if (customFrom && tr.date < customFrom) return false;
      if (customTo && tr.date > customTo) return false;
      return true;
    });
  }, [allBudgetTransfers, period, customFrom, customTo, today]);

  const handleDeleteTransfer = async (tr: Transfer) => {
    await deleteTransfer(tr.id);
    showToast("Transfer deleted");
  };

  const filteredTxs = React.useMemo(() => {
    if (period === "all") return allBudgetTxs;
    if (period === "this_month") {
      const { from, to } = getMonthRange(0, today);
      return allBudgetTxs.filter((t) => t.date >= from && t.date <= to);
    }
    if (period === "last_month") {
      const { from, to } = getMonthRange(-1, today);
      return allBudgetTxs.filter((t) => t.date >= from && t.date <= to);
    }
    if (period === "this_year") {
      const yearPrefix = today.slice(0, 4);
      return allBudgetTxs.filter((t) => t.date.startsWith(yearPrefix));
    }
    return allBudgetTxs.filter((t) => {
      if (customFrom && t.date < customFrom) return false;
      if (customTo && t.date > customTo) return false;
      return true;
    });
  }, [allBudgetTxs, period, today, customFrom, customTo]);

  const periodStats = React.useMemo(() => {
    let income = 0;
    let spent = 0;
    const catMap = new Map<TransactionCategory, number>();

    for (const tx of filteredTxs) {
      if (tx.type === "income") {
        income += tx.amount;
      } else {
        spent += tx.amount;
        catMap.set(tx.category, (catMap.get(tx.category) ?? 0) + tx.amount);
      }
    }

    const topCategories = Array.from(catMap.entries())
      .map(([category, amount]) => ({
        category,
        amount,
        pct: spent > 0 ? Math.round((amount / spent) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);

    return { income, spent, net: income - spent, topCategories };
  }, [filteredTxs]);

  if (!budget || !calc) return null;

  const budgetExpenses = expenses
    .filter((e) => e.budgetId === budget.id)
    .sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate));
  const pendingPlannedCount = budgetExpenses.filter((e) => getRemainingOccurrences(e) > 0).length;

  const fmtPref = {
    numberFormat: settings.preferences.numberFormat,
    showDecimals: settings.preferences.showDecimals,
  };
  const hideBalances = Boolean(settings.preferences.hideBalances);
  const fmt = (minor: number) =>
    hideBalances ? `${budget.currency} ••••` : formatMoney(minor, budget.currency, fmtPref);

  const openAddTx = (defaultType: TransactionType) => {
    setEditingTx(null);
    setTxDefaultType(defaultType);
    setTxModalOpen(true);
  };

  const handleDeleteTx = async (tx: Transaction) => {
    await deleteTransaction(tx.id);
    showToast(`Deleted "${tx.description}"`);
  };

  const handleDeleteExpense = async (exp: Expense) => {
    await deleteExpense(exp.id);
    showToast(`Removed planned expense "${exp.name}"`);
  };

  const handleArchiveAccount = async () => {
    if (!window.confirm(`Archive "${budget.name}"? You can restore it anytime in Settings.`)) {
      return;
    }
    onClose();
    await archiveBudget(budget.id);
    showToast(`Archived "${budget.name}"`);
  };

  const handleDeleteAccount = async () => {
    if (
      !window.confirm(
        `Permanently delete "${budget.name}" and all its transactions, planned expenses, and transfers?`
      )
    ) {
      return;
    }
    onClose();
    await deleteBudgetCascade(budget.id);
    showToast(`Deleted "${budget.name}"`);
  };

  return (
    <>
      <Modal
        open={Boolean(budgetId && budget && calc)}
        onClose={onClose}
        title={budget.name}
        description={`${budget.currency} wallet`}
        headerAction={
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setEditBudgetOpen(true)}
              aria-label={`Edit ${budget.name} settings`}
              title="Edit wallet settings"
            >
              <Pencil className="h-4 w-4" aria-hidden="true" />
            </Button>
            {budget.status === "active" && (
              <Button
                variant="ghost"
                size="icon"
                onClick={handleArchiveAccount}
                aria-label={`Archive ${budget.name}`}
                title="Archive wallet"
              >
                <Archive className="h-4 w-4" aria-hidden="true" />
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              onClick={handleDeleteAccount}
              aria-label={`Delete ${budget.name}`}
              title="Delete wallet"
              className="text-[var(--danger-text)] hover:text-[var(--danger-text)] hover:bg-[var(--danger-soft)]"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        }
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-6">
          {/* Top Section: Prominent Wallet Card + Add Expense / Add Income */}
          <div className="space-y-3.5">
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ type: "spring", stiffness: 340, damping: 28 }}
            >
              <WalletCard
                budget={budget}
                calc={calc}
                variant="detail"
                isFront
                hideBalances={hideBalances}
                fmtPref={fmtPref}
              />
            </motion.div>

            <div className="grid grid-cols-2 gap-2.5">
              <Button
                variant="primary"
                size="md"
                className="w-full min-h-[48px] px-3 gap-1.5 whitespace-nowrap"
                onClick={() => openAddTx("expense")}
              >
                <DollarSign className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Add Expense</span>
              </Button>
              <Button
                variant="secondary"
                size="md"
                className="w-full min-h-[48px] px-3 gap-1.5 whitespace-nowrap"
                onClick={() => openAddTx("income")}
              >
                <Plus className="h-4 w-4 shrink-0 text-[var(--success-text)]" aria-hidden="true" />
                <span>Add Income</span>
              </Button>
            </div>

            {budgets.length >= 2 && (
              <Button
                variant="secondary"
                size="sm"
                className="w-full min-h-[44px] px-3 gap-1.5 whitespace-nowrap"
                onClick={() => setTransferOpen(true)}
              >
                <ArrowLeftRight className="h-4 w-4 shrink-0 text-[var(--accent-text)]" aria-hidden="true" />
                <span>Transfer</span>
              </Button>
            )}
          </div>

          {/* 3 Essential Lifetime Figures: Lavender Indigo Brand Highlight Strip */}
          <div
            className="relative overflow-hidden rounded-[20px] text-white shadow-[0_14px_30px_-14px_rgba(147,95,240,0.45)]"
            style={{ background: "var(--brand-violet-gradient)" }}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{ background: "var(--brand-glass-shine)" }}
            />
            <div className="relative z-10 grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-white/25">
              <div className="px-4 py-3.5">
                <p className="text-[11px] font-medium text-white/80">Current Balance</p>
                <p className="mt-1 text-lg sm:text-xl metric-value text-white truncate">
                  {fmt(calc.currentBalance)}
                </p>
              </div>
              <div className="px-4 py-3.5">
                <p className="text-[11px] font-medium text-white/80 inline-flex items-center gap-1">
                  <Plus className="h-3.5 w-3.5 text-[#C0EF00]" aria-hidden="true" />
                  <span>Total Income</span>
                </p>
                <p className="mt-1 text-lg sm:text-xl metric-value text-[#C0EF00] truncate">
                  +{fmt(calc.totalIncome)}
                </p>
              </div>
              <div className="px-4 py-3.5">
                <p className="text-[11px] font-medium text-white/80 inline-flex items-center gap-1">
                  <DollarSign className="h-3.5 w-3.5 text-white/80" aria-hidden="true" />
                  <span>Total Expenses</span>
                </p>
                <p className="mt-1 text-lg sm:text-xl metric-value text-white truncate">
                  {fmt(calc.actualExpenses)}
                </p>
              </div>
            </div>
          </div>

          {calc.scenarios.high.isOverBudget && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-[14px] border border-[var(--danger)]/40 bg-[var(--danger-soft)] p-3.5 text-xs"
            >
              <AlertTriangle
                className="h-4 w-4 shrink-0 text-[var(--danger-text)] mt-0.5"
                aria-hidden="true"
              />
              <p className="text-[var(--text-primary)]">
                <strong className="text-[var(--danger-text)]">
                  Planned obligations exceed balance by {fmt(calc.scenarios.high.deficitAmount)}.
                </strong>{" "}
                Safe daily allowance is set to 0 until expenses are lowered or income is added.
              </p>
            </div>
          )}

          {/* Lifetime Date-Range Filter & Simple Financial Summary */}
          <section aria-label="Financial summary" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  Financial Summary
                </h3>
                <button
                  type="button"
                  onClick={() => setReportModalOpen(true)}
                  className="inline-flex items-center gap-1 min-h-[44px] rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 text-xs font-semibold text-[var(--accent-text)] hover:bg-[var(--surface-elevated)] transition-colors"
                >
                  <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>PDF</span>
                </button>
              </div>
              <div
                className="flex flex-wrap items-center gap-1.5"
                role="tablist"
                aria-label="Filter history by date range"
              >
                {(
                  [
                    { id: "all", label: "All Time" },
                    { id: "this_month", label: "This Month" },
                    { id: "last_month", label: "Last Month" },
                    { id: "this_year", label: "This Year" },
                    { id: "custom", label: "Custom" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={period === item.id}
                    onClick={() => setPeriod(item.id)}
                    className={cn(
                      "min-h-[44px] rounded-full px-3.5 text-xs font-bold border transition-all",
                      period === item.id
                        ? "bg-[#C0EF00] text-[#161618] border-transparent"
                        : "bg-[var(--surface-subtle)] text-[var(--text-secondary)] border-[var(--border)] hover:text-white"
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {period === "custom" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="min-w-0">
                  <label htmlFor="wallet-from" className="block text-xs text-[var(--text-secondary)] mb-1">
                    From
                  </label>
                  <input
                    id="wallet-from"
                    type="date"
                    value={customFrom}
                    onChange={(e) => setCustomFrom(e.target.value)}
                    className="w-full min-w-0 h-11 min-h-[44px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 text-sm text-[var(--text-primary)]"
                  />
                </div>
                <div className="min-w-0">
                  <label htmlFor="wallet-to" className="block text-xs text-[var(--text-secondary)] mb-1">
                    To
                  </label>
                  <input
                    id="wallet-to"
                    type="date"
                    value={customTo}
                    onChange={(e) => setCustomTo(e.target.value)}
                    className="w-full min-w-0 h-11 min-h-[44px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 text-sm text-[var(--text-primary)]"
                  />
                </div>
              </div>
            )}

            <div className="rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span className="text-[var(--text-secondary)]">
                    In:{" "}
                    <strong className="text-[var(--success-text)]">
                      +{fmt(periodStats.income)}
                    </strong>
                  </span>
                  <span className="text-[var(--text-secondary)]">
                    Out:{" "}
                    <strong className="text-[var(--text-primary)]">
                      -{fmt(periodStats.spent)}
                    </strong>
                  </span>
                </div>
                <span className="text-[var(--text-secondary)]">
                  Net:{" "}
                  <strong
                    className={
                      periodStats.net >= 0
                        ? "text-[var(--success-text)]"
                        : "text-[var(--danger-text)]"
                    }
                  >
                    {periodStats.net >= 0 ? "+" : "-"}
                    {fmt(Math.abs(periodStats.net))}
                  </strong>
                </span>
              </div>

              {periodStats.topCategories.length > 0 ? (
                <div className="space-y-2 pt-2 border-t border-[var(--border)]">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                    Where money is spent
                  </p>
                  <ul className="space-y-2">
                    {periodStats.topCategories.map((cat) => (
                      <li key={cat.category} className="space-y-1">
                        <div className="flex items-center justify-between text-xs tabular-nums">
                          <span className="font-medium text-[var(--text-primary)]">
                            {cat.category}
                          </span>
                          <span className="text-[var(--text-secondary)]">
                            <strong className="text-[var(--text-primary)]">
                              {fmt(cat.amount)}
                            </strong>{" "}
                            ({cat.pct}%)
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-[var(--surface-subtle)] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[var(--accent)]"
                            style={{ width: `${cat.pct}%` }}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="text-xs text-[var(--text-secondary)] pt-1 border-t border-[var(--border)]">
                  No spending recorded in this date range yet.
                </p>
              )}
            </div>
          </section>

          {/* Chronological Transaction History */}
          <section aria-label="Transaction history" className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Transactions ({filteredTxs.length})
              </h3>
            </div>

            {filteredTxs.length === 0 ? (
              <div className="rounded-[16px] border border-[var(--border)] bg-[var(--surface-subtle)] p-6 text-center">
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  No transactions in this period
                </p>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  Add an expense or income above, or switch the filter to All Time.
                </p>
              </div>
            ) : (
              <ul className="rounded-[16px] border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border)] overflow-hidden">
                {filteredTxs.map((tx) => {
                  const isIncome = tx.type === "income";
                  return (
                    <li
                      key={tx.id}
                      className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 hover:bg-[var(--surface-subtle)]/50 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          aria-hidden="true"
                          className={cn(
                            "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px]",
                            isIncome
                              ? "bg-[var(--success-soft)] text-[var(--success-text)]"
                              : "bg-[var(--surface-subtle)] text-[var(--text-secondary)]"
                          )}
                        >
                          {isIncome ? (
                            <ArrowDownLeft className="h-4 w-4" />
                          ) : (
                            <ArrowUpRight className="h-4 w-4" />
                          )}
                        </span>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                              {tx.description}
                            </p>
                            {tx.type === "reserve_usage" && (
                              <span className="inline-flex items-center gap-0.5 rounded-[6px] bg-[var(--warning-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--warning-text)]">
                                <Shield className="h-2.5 w-2.5" aria-hidden="true" />
                                Reserve
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                            {formatShortDate(tx.date)} · {tx.category}
                            {tx.notes ? ` · ${tx.notes}` : ""}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-1 pl-12 sm:pl-0 shrink-0">
                        <span
                          className={cn(
                            "text-sm font-bold tabular-nums mr-1",
                            isIncome
                              ? "text-[var(--success-text)]"
                              : "text-[var(--text-primary)]"
                          )}
                        >
                          {isIncome ? "+" : "-"}
                          {fmt(tx.amount)}
                        </span>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            setEditingTx(tx);
                            setTxDefaultType(tx.type);
                            setTxModalOpen(true);
                          }}
                          aria-label={`Edit ${tx.description}`}
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDeleteTx(tx)}
                          aria-label={`Delete ${tx.description}`}
                          className="text-[var(--danger-text)] hover:text-[var(--danger-text)] hover:bg-[var(--danger-soft)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {filteredTransfers.length > 0 && (
            <section aria-label="Account transfers" className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  Transfers ({filteredTransfers.length})
                </h3>
              </div>
              <ul className="rounded-[16px] border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border)] overflow-hidden">
                {filteredTransfers.map((tr) => {
                  const isIncoming = tr.toBudgetId === budget.id;
                  const peerId = isIncoming ? tr.fromBudgetId : tr.toBudgetId;
                  const peerName = budgetsById[peerId]?.name ?? "Deleted Account";
                  return (
                    <li
                      key={tr.id}
                      className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 hover:bg-[var(--surface-subtle)]/50 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          aria-hidden="true"
                          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[var(--accent-soft)] text-[var(--accent-text)]"
                        >
                          <ArrowLeftRight className="h-4 w-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                            {isIncoming ? `From ${peerName}` : `To ${peerName}`}
                          </p>
                          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                            {formatShortDate(tr.date)} · Transfer
                            {tr.notes ? ` · ${tr.notes}` : ""}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center justify-between sm:justify-end gap-1 pl-12 sm:pl-0 shrink-0">
                        <span
                          className={cn(
                            "text-sm font-bold tabular-nums mr-1",
                            isIncoming ? "text-[var(--accent-text)]" : "text-[var(--text-primary)]"
                          )}
                        >
                          {isIncoming ? "+" : "-"}
                          {fmt(tr.amount)}
                        </span>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDeleteTransfer(tr)}
                          aria-label="Delete transfer"
                          className="text-[var(--danger-text)] hover:text-[var(--danger-text)] hover:bg-[var(--danger-soft)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {/* Collapsible Planning Tools (Preserves Planned Expenses, Scenarios, Reserve) */}
          <div className="space-y-2.5 pt-2 border-t border-[var(--border)]">
            <div className="rounded-[16px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
              <button
                type="button"
                onClick={() => setPlannedOpen((v) => !v)}
                aria-expanded={plannedOpen}
                className="w-full min-h-[48px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[var(--surface-subtle)]/50 transition-colors"
              >
                <div>
                  <p className="text-sm font-semibold text-[var(--text-primary)]">
                    Planned Expenses ({budgetExpenses.length})
                  </p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {pendingPlannedCount} unpaid
                  </p>
                </div>
                <ChevronDown
                  className={cn(
                    "h-4 w-4 text-[var(--text-secondary)] transition-transform duration-200",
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
                    transition={{ duration: 0.18 }}
                    className="overflow-hidden border-t border-[var(--border)]"
                  >
                    <div className="p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs text-[var(--text-secondary)]">
                          Reserved automatically from your safe daily allowance.
                        </p>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setEditingExpense(null);
                            setExpenseModalOpen(true);
                          }}
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Add Planned</span>
                        </Button>
                      </div>

                      {budgetExpenses.length === 0 ? (
                        <p className="text-xs text-[var(--text-secondary)] py-2">
                          No planned expenses yet.
                        </p>
                      ) : (
                        <ul className="divide-y divide-[var(--border)]">
                          {budgetExpenses.map((exp) => {
                            const rem = getRemainingOccurrences(exp);
                            return (
                              <li
                                key={exp.id}
                                className="py-2.5 flex flex-wrap items-center justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                                    {exp.name}{" "}
                                    <span className="font-normal text-[var(--text-secondary)]">
                                      ({exp.type})
                                    </span>
                                  </p>
                                  <p className="text-[11px] text-[var(--text-secondary)] tabular-nums">
                                    {exp.type === "fixed"
                                      ? fmt(exp.fixedAmount)
                                      : `${fmt(exp.minimumAmount)} to ${fmt(exp.maximumAmount)}`}
                                    {` · Due ${formatShortDate(exp.nextDueDate)}`}
                                  </p>
                                </div>
                                <div className="flex items-center gap-1">
                                  {rem > 0 && (
                                    <Button
                                      variant="secondary"
                                      size="sm"
                                      onClick={() => setRecordingExpense(exp)}
                                    >
                                      <CheckCircle2
                                        className="h-3.5 w-3.5 text-[var(--success-text)]"
                                        aria-hidden="true"
                                      />
                                      <span>Record</span>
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
                                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => handleDeleteExpense(exp)}
                                    aria-label={`Delete ${exp.name}`}
                                    className="text-[var(--danger-text)]"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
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
            </div>

            <div className="rounded-[16px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
              <button
                type="button"
                onClick={() => setPlanningOpen((v) => !v)}
                aria-expanded={planningOpen}
                className="w-full min-h-[48px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[var(--surface-subtle)]/50 transition-colors"
              >
                <div>
                  <p className="text-sm font-semibold text-[var(--text-primary)]">
                    Daily Allowance, Scenarios & Reserve
                  </p>
                  <p className="text-xs text-[var(--text-secondary)] tabular-nums">
                    Safe {formatMoney(calc.safeDailyBudget, budget.currency, { showDecimals: false })} / day ·{" "}
                    {calc.reserveMethod === "fixed"
                      ? `Fixed ${fmt(calc.reserveFixedAmount)}`
                      : `${calc.reservePercentage}% reserve`}
                  </p>
                </div>
                <ChevronDown
                  className={cn(
                    "h-4 w-4 text-[var(--text-secondary)] transition-transform duration-200",
                    planningOpen && "rotate-180"
                  )}
                  aria-hidden="true"
                />
              </button>

              <AnimatePresence initial={false}>
                {planningOpen && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.18 }}
                    className="overflow-hidden border-t border-[var(--border)]"
                  >
                    <div className="p-4 space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {SCENARIO_CARDS.map((card) => {
                          const sc = calc.scenarios[card.key];
                          return (
                            <div
                              key={card.key}
                              className={cn(
                                "rounded-[12px] p-3 border",
                                card.key === "high"
                                  ? "bg-[var(--surface-subtle)] border-[var(--accent)]"
                                  : "bg-[var(--surface)] border-[var(--border)]"
                              )}
                            >
                              <p className="text-[11px] font-semibold text-[var(--text-secondary)]">
                                {card.title}
                              </p>
                              <p className="mt-1 text-base font-bold tabular-nums text-[var(--text-primary)]">
                                {formatMoney(sc.dailyAllowance, budget.currency, {
                                  showDecimals: false,
                                })}
                                <span className="text-[11px] font-normal text-[var(--text-secondary)]">
                                  {" "}/ d
                                </span>
                              </p>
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
            </div>
          </div>
        </div>
      </Modal>

      <TransactionFormModal
        open={txModalOpen}
        onClose={() => {
          setTxModalOpen(false);
          setEditingTx(null);
        }}
        budgets={budgets}
        defaultBudgetId={budget.id}
        defaultType={txDefaultType}
        editingTransaction={editingTx}
      />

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

      <MonthlyReportModal
        open={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
      />

      <TransferModal
        open={transferOpen}
        onClose={() => setTransferOpen(false)}
        budgets={budgets}
        defaultFromBudgetId={budget.id}
      />
    </>
  );
}

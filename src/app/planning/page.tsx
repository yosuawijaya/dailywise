"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  CalendarRange,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Pencil,
  Plus,
  Shield,
  Target,
  Trash2,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { CustomSelect } from "@/components/ui/Select";
import { CalculationBreakdown } from "@/components/dashboard/CalculationBreakdown";
import { ExpenseFormModal } from "@/components/expenses/ExpenseFormModal";
import { RecordActualModal } from "@/components/expenses/RecordActualModal";
import { MonthlyBudgetModal } from "@/components/planning/MonthlyBudgetModal";
import { CategoryLimitModal } from "@/components/planning/CategoryLimitModal";
import { SavingsGoalModal } from "@/components/planning/SavingsGoalModal";
import { useDailywiseData } from "@/hooks/useDailywiseData";
import { useToast } from "@/components/providers/AppProviders";
import {
  contributeToSavingsGoal,
  deleteCategoryLimit,
  deleteExpense,
  deleteMonthlyBudget,
  deleteSavingsGoal,
  updateBudget,
} from "@/lib/db";
import { formatMoney, fromMinorUnits, toMinorUnits } from "@/lib/currency";
import { formatShortDate, getTodayISO } from "@/lib/date";
import {
  calculateCategoryLimit,
  calculateMonthlyBudget,
  calculateSavingsGoal,
  calculateSpendingForecast,
  getRemainingOccurrences,
} from "@/features/calculations/engine";
import type {
  CategoryLimit,
  Expense,
  ExpenseFrequency,
  MonthlyBudget,
  ReserveMethod,
  SavingsGoal,
  ScenarioKey,
} from "@/types/domain";
import { cn } from "@/lib/utils";

type PlanningTab = "overview" | "budgets" | "goals" | "expenses" | "reserve";

const PLANNING_TABS: { id: PlanningTab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "budgets", label: "Budgets & Limits" },
  { id: "goals", label: "Goals" },
  { id: "expenses", label: "Planned" },
  { id: "reserve", label: "Reserve" },
];

const SCENARIO_CARDS: { key: ScenarioKey; title: string; tag: string; basis: string }[] = [
  { key: "low", title: "Low", tag: "Optimistic", basis: "Minimum estimates" },
  { key: "medium", title: "Expected", tag: "Balanced", basis: "Expected estimates" },
  { key: "high", title: "High", tag: "Safe", basis: "Maximum estimates" },
];

const FREQUENCY_LABEL: Record<ExpenseFrequency, string> = {
  once: "One-time",
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
  quarterly: "Quarterly",
  yearly: "Yearly",
  multiple: "Multiple",
};

function shiftMonth(ym: string, delta: number): string {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1, 1));
  return d.toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export default function PlanningPage() {
  const { showToast } = useToast();
  const {
    isLoading,
    activeBudgets,
    budgets,
    budgetsById,
    expenses,
    transactions,
    monthlyBudgets,
    categoryLimits,
    savingsGoals,
    calculationsById,
    settings,
  } = useDailywiseData();

  const selectableBudgets = activeBudgets.length > 0 ? activeBudgets : budgets;
  const [activeTab, setActiveTab] = React.useState<PlanningTab>("overview");
  const [selectedBudgetId, setSelectedBudgetId] = React.useState<string>("");
  const [selectedPeriod, setSelectedPeriod] = React.useState<string>(() =>
    getTodayISO().slice(0, 7)
  );
  const [activeScenario, setActiveScenario] = React.useState<ScenarioKey>("high");

  // Modals state
  const [expenseModalOpen, setExpenseModalOpen] = React.useState(false);
  const [editingExpense, setEditingExpense] = React.useState<Expense | null>(null);
  const [recordingExpense, setRecordingExpense] = React.useState<Expense | null>(null);

  const [mbModalOpen, setMbModalOpen] = React.useState(false);
  const [editingMb, setEditingMb] = React.useState<MonthlyBudget | null>(null);

  const [clModalOpen, setClModalOpen] = React.useState(false);
  const [editingCl, setEditingCl] = React.useState<CategoryLimit | null>(null);

  const [goalModalOpen, setGoalModalOpen] = React.useState(false);
  const [editingGoal, setEditingGoal] = React.useState<SavingsGoal | null>(null);
  const [contributingGoalId, setContributingGoalId] = React.useState<string | null>(null);
  const [contributeInput, setContributeInput] = React.useState("");

  const activeBudget =
    selectableBudgets.find((b) => b.id === selectedBudgetId) ?? selectableBudgets[0] ?? null;
  const calc = activeBudget ? calculationsById[activeBudget.id] : undefined;

  // Inline reserve editor state synced with activeBudget
  const [reserveMethodDraft, setReserveMethodDraft] = React.useState<ReserveMethod | null>(null);
  const [reservePctDraft, setReservePctDraft] = React.useState<string | null>(null);
  const [reserveFixedDraft, setReserveFixedDraft] = React.useState<string | null>(null);
  const [savingReserve, setSavingReserve] = React.useState(false);

  const currentReserveMethod: ReserveMethod =
    reserveMethodDraft ?? activeBudget?.reserveMethod ?? "percentage";
  const currentReservePct =
    reservePctDraft ?? String(activeBudget?.reservePercentage ?? 10);
  const currentReserveFixed =
    reserveFixedDraft ??
    (activeBudget?.reserveFixedAmount
      ? String(fromMinorUnits(activeBudget.reserveFixedAmount, activeBudget.currency))
      : "0");

  const resetReserveDrafts = () => {
    setReserveMethodDraft(null);
    setReservePctDraft(null);
    setReserveFixedDraft(null);
  };

  const budgetExpenses = React.useMemo(
    () => (activeBudget ? expenses.filter((e) => e.budgetId === activeBudget.id) : []),
    [expenses, activeBudget]
  );

  const fixedExpenses = React.useMemo(
    () => budgetExpenses.filter((e) => e.type === "fixed"),
    [budgetExpenses]
  );
  const estimatedExpenses = React.useMemo(
    () => budgetExpenses.filter((e) => e.type === "estimated"),
    [budgetExpenses]
  );

  const upcomingExpenses = React.useMemo(
    () =>
      budgetExpenses
        .filter((e) => getRemainingOccurrences(e) > 0)
        .slice()
        .sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate)),
    [budgetExpenses]
  );

  // Monthly budgets for selected period & historical months
  const periodMonthlyBudgets = React.useMemo(
    () =>
      monthlyBudgets
        .filter((mb) => mb.period === selectedPeriod)
        .map((mb) => calculateMonthlyBudget(mb, transactions, budgetsById)),
    [monthlyBudgets, selectedPeriod, transactions, budgetsById]
  );

  const historicalMonthlyBudgets = React.useMemo(
    () =>
      monthlyBudgets
        .filter((mb) => mb.period !== selectedPeriod)
        .map((mb) => calculateMonthlyBudget(mb, transactions, budgetsById)),
    [monthlyBudgets, selectedPeriod, transactions, budgetsById]
  );

  // Category limits for selected period
  const periodCategoryLimits = React.useMemo(
    () =>
      categoryLimits
        .filter((cl) => cl.period === selectedPeriod)
        .map((cl) => calculateCategoryLimit(cl, transactions, budgetsById)),
    [categoryLimits, selectedPeriod, transactions, budgetsById]
  );

  const goalCalculations = React.useMemo(
    () => savingsGoals.map((goal) => calculateSavingsGoal(goal)),
    [savingsGoals]
  );

  async function handleContributeGoal(goal: SavingsGoal, e: React.FormEvent) {
    e.preventDefault();
    const parsed = Number(contributeInput);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      showToast("Enter a positive amount to contribute", "error");
      return;
    }
    try {
      await contributeToSavingsGoal(goal.id, toMinorUnits(parsed, goal.currency));
      setContributingGoalId(null);
      setContributeInput("");
      showToast(`Added ${formatMoney(toMinorUnits(parsed, goal.currency), goal.currency)} to "${goal.name}"`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to update goal", "error");
    }
  }

  async function handleDeleteGoal(goal: SavingsGoal) {
    if (!window.confirm(`Delete savings goal "${goal.name}"?`)) return;
    try {
      await deleteSavingsGoal(goal.id);
      showToast("Savings goal deleted");
    } catch {
      showToast("Failed to delete savings goal", "error");
    }
  }

  async function handleSaveReserve(e: React.FormEvent) {
    e.preventDefault();
    if (!activeBudget) return;

    if (currentReserveMethod === "percentage") {
      const pct = Number(currentReservePct);
      if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
        showToast("Reserve percentage must be between 0% and 100%", "error");
        return;
      }
      setSavingReserve(true);
      try {
        await updateBudget(activeBudget.id, {
          reserveMethod: "percentage",
          reservePercentage: pct,
        });
        resetReserveDrafts();
        showToast(`Reserve updated to ${pct}%`);
      } finally {
        setSavingReserve(false);
      }
    } else {
      const fixedVal = Number(currentReserveFixed);
      if (!Number.isFinite(fixedVal) || fixedVal < 0) {
        showToast("Fixed reserve amount must be zero or greater", "error");
        return;
      }
      setSavingReserve(true);
      try {
        await updateBudget(activeBudget.id, {
          reserveMethod: "fixed",
          reserveFixedAmount: toMinorUnits(fixedVal, activeBudget.currency),
        });
        resetReserveDrafts();
        showToast(
          `Reserve updated to ${formatMoney(
            toMinorUnits(fixedVal, activeBudget.currency),
            activeBudget.currency
          )}`
        );
      } finally {
        setSavingReserve(false);
      }
    }
  }

  async function handleDeleteExpense(exp: Expense) {
    if (!window.confirm(`Delete planned expense "${exp.name}"?`)) return;
    try {
      await deleteExpense(exp.id);
      showToast("Planned expense deleted");
    } catch {
      showToast("Failed to delete planned expense", "error");
    }
  }

  async function handleDeleteMonthlyBudget(mb: MonthlyBudget) {
    if (!window.confirm(`Delete ${formatMonthLabel(mb.period)} (${mb.currency}) budget?`)) return;
    try {
      await deleteMonthlyBudget(mb.id);
      showToast("Monthly budget deleted");
    } catch {
      showToast("Failed to delete monthly budget", "error");
    }
  }

  async function handleDeleteCategoryLimit(cl: CategoryLimit) {
    if (!window.confirm(`Delete "${cl.category}" spending limit?`)) return;
    try {
      await deleteCategoryLimit(cl.id);
      showToast("Category limit deleted");
    } catch {
      showToast("Failed to delete category limit", "error");
    }
  }

  if (isLoading) {
    return (
      <div className="max-w-[1160px] mx-auto space-y-6">
        <h1 className="sr-only">Planning</h1>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-24 rounded-[18px] bg-[var(--surface-subtle)] animate-pulse"
            />
          ))}
        </div>
        <div className="h-48 rounded-[20px] bg-[var(--surface-subtle)] animate-pulse" />
      </div>
    );
  }

  if (!activeBudget || !calc) {
    return (
      <div className="max-w-[1160px] mx-auto space-y-6">
        <h1 className="sr-only">Planning</h1>
        <div className="surface-card p-8 sm:p-10 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[14px] bg-[var(--surface-subtle)] text-[var(--text-secondary)]">
            <CalendarRange className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="space-y-1.5 max-w-sm mx-auto">
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">Nothing here yet</h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Add a wallet card first to set budgets, goals, and your daily spending target.
            </p>
          </div>
          <div className="pt-1">
            <Link
              href="/"
              className="inline-flex items-center justify-center gap-2 min-h-[44px] rounded-[12px] bg-[var(--text-primary)] text-[var(--bg)] px-5 text-sm font-semibold hover:opacity-90 transition-opacity"
            >
              <Wallet className="h-4 w-4" aria-hidden="true" />
              Go to Wallet
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const activeScenarioResult = calc.scenarios[activeScenario];
  const remainingPlannedHigh =
    calc.remainingFixedExpenses + calc.scenarios.high.remainingEstimatedExpenses;

  const renderExpenseRow = (exp: Expense) => {
    const remaining = getRemainingOccurrences(exp);
    const isCompleted = remaining === 0;
    return (
      <div
        key={exp.id}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 sm:px-5 py-4 hover:bg-[var(--surface-subtle)]/40 transition-colors"
      >
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <p
              className={cn(
                "text-sm font-semibold text-[var(--text-primary)] truncate",
                isCompleted && "line-through text-[var(--text-muted)]"
              )}
            >
              {exp.name}
            </p>
            <span className="inline-flex items-center rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
              {exp.category}
            </span>
            <span className="inline-flex items-center rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-muted)]">
              {FREQUENCY_LABEL[exp.frequency] ?? exp.frequency}
            </span>
            {isCompleted && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--success-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--success-text)]">
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                Paid
              </span>
            )}
          </div>
          <p className="text-xs text-[var(--text-secondary)] tabular-nums">
            {exp.type === "fixed" ? (
              <span>{formatMoney(exp.fixedAmount, activeBudget.currency)}</span>
            ) : (
              <span>
                {formatMoney(exp.minimumAmount, activeBudget.currency)} /{" "}
                {formatMoney(exp.expectedAmount, activeBudget.currency)} /{" "}
                {formatMoney(exp.maximumAmount, activeBudget.currency)}
              </span>
            )}
            <span>
              {" "}
              · {exp.completedOccurrences}/{exp.totalOccurrences} paid
            </span>
            {exp.actualAmount > 0 && (
              <span> · Actual {formatMoney(exp.actualAmount, activeBudget.currency)}</span>
            )}
            {exp.nextDueDate && <span> · Due {formatShortDate(exp.nextDueDate)}</span>}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!isCompleted && (
            <Button size="sm" variant="secondary" onClick={() => setRecordingExpense(exp)}>
              Record Actual
            </Button>
          )}
          <button
            type="button"
            onClick={() => {
              setEditingExpense(exp);
              setExpenseModalOpen(true);
            }}
            className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)] transition-colors"
            aria-label={`Edit ${exp.name}`}
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => handleDeleteExpense(exp)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] text-[var(--text-secondary)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger-text)] transition-colors"
            aria-label={`Delete ${exp.name}`}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-[1160px] mx-auto space-y-6">
      <h1 className="sr-only">Planning</h1>
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        {selectableBudgets.length > 1 ? (
          <div className="min-w-[180px] flex-1 sm:flex-none sm:w-64">
            <CustomSelect
              value={activeBudget.id}
              onChange={(val) => {
                setSelectedBudgetId(val);
                resetReserveDrafts();
              }}
              ariaLabel="Select wallet for planning"
              options={selectableBudgets.map((b) => ({
                value: b.id,
                label: `${b.name} (${b.currency})`,
              }))}
            />
          </div>
        ) : (
          <div />
        )}

        <div className="inline-flex items-center rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface)] px-0.5 min-h-[44px] ml-auto">
          <button
            type="button"
            onClick={() => setSelectedPeriod((p) => shiftMonth(p, -1))}
            className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)] transition-colors"
            aria-label="Previous month"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <span className="px-2 text-xs font-semibold text-[var(--text-primary)] tabular-nums whitespace-nowrap">
            {formatMonthLabel(selectedPeriod)}
          </span>
          <button
            type="button"
            onClick={() => setSelectedPeriod((p) => shiftMonth(p, 1))}
            className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)] transition-colors"
            aria-label="Next month"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Internal Section Tabs (3-col wrap on iPhone so nothing clips, single pill bar on iPad+) */}
      <div
        role="tablist"
        aria-label="Planning sections"
        className="grid grid-cols-3 sm:flex items-center gap-1 rounded-[20px] sm:rounded-full border border-[var(--border)] bg-[var(--surface)] p-1.5"
      >
        {PLANNING_TABS.map((tab, idx) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              tabIndex={active ? 0 : -1}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => {
                if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                  e.preventDefault();
                  const nextIdx =
                    e.key === "ArrowRight"
                      ? (idx + 1) % PLANNING_TABS.length
                      : (idx - 1 + PLANNING_TABS.length) % PLANNING_TABS.length;
                  setActiveTab(PLANNING_TABS[nextIdx].id);
                  const tabs = e.currentTarget.parentElement?.querySelectorAll<HTMLElement>('[role="tab"]');
                  tabs?.[nextIdx]?.focus();
                }
              }}
              className={cn(
                "min-h-[44px] shrink-0 sm:flex-1 rounded-full px-3.5 text-xs sm:text-sm font-bold whitespace-nowrap transition-all",
                active
                  ? "bg-[#C0EF00] text-[#161618]"
                  : "text-[var(--text-secondary)] hover:text-white"
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: BUDGET OVERVIEW */}
      {activeTab === "overview" && (
        <div className="space-y-5">
          <section
            className="relative overflow-hidden rounded-[24px] p-5 sm:p-6 space-y-5 text-white shadow-[0_18px_36px_-16px_rgba(147,95,240,0.45)]"
            style={{
              background: "linear-gradient(145deg, #9D6DF5 0%, #935FF0 55%, #7E48E4 100%)",
            }}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  "linear-gradient(125deg, transparent 18%, rgba(255,255,255,0.2) 18%, rgba(255,255,255,0.2) 32%, transparent 32%)",
              }}
            />
            <div className="relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-white/85">
                  Safe to spend today · {activeBudget.name}
                </p>
                <p className="mt-1.5 text-3xl sm:text-4xl metric-value text-[#C0EF00]">
                  {formatMoney(calc.safeDailyBudget, activeBudget.currency)}
                  <span className="text-sm font-semibold tracking-normal text-white/80">
                    {" "}
                    / day
                  </span>
                </p>
                <p className="mt-1.5 text-xs text-white/80 tabular-nums">
                  {calc.remainingSpendingDays} active days left
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab("reserve")}
                  className="inline-flex items-center justify-center min-h-[44px] rounded-full bg-white/15 hover:bg-white/25 border border-white/25 px-4 text-xs sm:text-sm font-semibold text-white transition-colors"
                >
                  Adjust Reserve
                </button>
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => {
                    setEditingExpense(null);
                    setExpenseModalOpen(true);
                  }}
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add Planned
                </Button>
              </div>
            </div>

            <div className="relative z-10 grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-white/25">
              <div className="space-y-1">
                <p className="text-[11px] font-medium text-white/75">Total Balance</p>
                <p className="text-base sm:text-lg metric-value text-white">
                  {formatMoney(calc.currentBalance, activeBudget.currency)}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-[11px] font-medium text-white/75">Unpaid Planned</p>
                <p className="text-base sm:text-lg metric-value text-white">
                  {formatMoney(remainingPlannedHigh, activeBudget.currency)}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-[11px] font-medium text-white/75">
                  Reserved (
                  {calc.reserveMethod === "fixed" ? "Fixed" : `${calc.reservePercentage}%`})
                </p>
                <p className="text-base sm:text-lg metric-value text-[#C0EF00]">
                  {formatMoney(calc.scenarios.high.reserveAmount, activeBudget.currency)}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-[11px] font-medium text-white/75">Spendable</p>
                <p className="text-base sm:text-lg metric-value text-white">
                  {formatMoney(calc.scenarios.high.spendableAmount, activeBudget.currency)}
                </p>
              </div>
            </div>
          </section>

          {/* Stage 7 Smart Features: End-of-Period Burn-Rate Forecast & Recurring Subscriptions */}
          {(() => {
            const forecast = calculateSpendingForecast(calc, transactions);
            const recurringExps = budgetExpenses.filter(
              (e) => e.frequency === "monthly" || e.frequency === "quarterly" || e.frequency === "yearly"
            );
            const monthlyRecurringMinor = recurringExps.reduce((sum, e) => {
              const unit = e.type === "fixed" ? e.fixedAmount : e.expectedAmount;
              if (e.frequency === "monthly") return sum + unit;
              if (e.frequency === "quarterly") return sum + Math.round(unit / 3);
              if (e.frequency === "yearly") return sum + Math.round(unit / 12);
              return sum;
            }, 0);

            return (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <section className="surface-card p-5 space-y-2.5" aria-label="Spending pace forecast">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold text-white">Pace Forecast</h2>
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                        forecast.status === "on_track"
                          ? "bg-[#C0EF00] text-[#161618]"
                          : forecast.status === "watch"
                            ? "bg-[var(--warning-soft)] text-[var(--warning-text)]"
                            : "bg-[var(--danger-soft)] text-[var(--danger-text)]"
                      )}
                    >
                      {forecast.status === "on_track"
                        ? "On track"
                        : forecast.status === "watch"
                          ? "Watch reserve"
                          : "Projected shortfall"}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div>
                      <p className="text-[11px] text-[var(--text-secondary)]">Avg Daily Burn</p>
                      <p className="mt-0.5 text-base sm:text-lg metric-value text-white">
                        {formatMoney(forecast.avgDailyBurn, activeBudget.currency)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-[var(--text-secondary)]">Projected End Balance</p>
                      <p
                        className={cn(
                          "mt-0.5 text-base sm:text-lg metric-value",
                          forecast.projectedEndBalance >= 0 ? "text-[#4ADE80]" : "text-[var(--danger-text)]"
                        )}
                      >
                        {formatMoney(forecast.projectedEndBalance, activeBudget.currency)}
                      </p>
                    </div>
                  </div>
                </section>

                <section className="surface-card p-5 space-y-2.5" aria-label="Recurring obligations tracker">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold text-white">Recurring &amp; Subscriptions</h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab("expenses")}
                      className="text-xs font-semibold text-[var(--accent-text)] hover:underline min-h-[44px] px-2"
                    >
                      Manage
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div>
                      <p className="text-[11px] text-[var(--text-secondary)]">Monthly Equivalent</p>
                      <p className="mt-0.5 text-base sm:text-lg metric-value text-[#C2A3FF]">
                        {formatMoney(monthlyRecurringMinor, activeBudget.currency)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-[var(--text-secondary)]">Active Plans</p>
                      <p className="mt-0.5 text-base sm:text-lg metric-value text-white">
                        {recurringExps.length} {recurringExps.length === 1 ? "item" : "items"}
                      </p>
                    </div>
                  </div>
                </section>
              </div>
            );
          })()}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Monthly Budget Snapshot */}
            <section className="surface-card p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Monthly Budget · {formatMonthLabel(selectedPeriod)}
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab("budgets")}
                  className="text-xs font-semibold text-[var(--accent-text)] hover:underline min-h-[44px] px-2"
                >
                  Manage
                </button>
              </div>

              {periodMonthlyBudgets.length === 0 ? (
                <div className="rounded-[14px] bg-[var(--surface-subtle)] p-4 text-center space-y-2.5">
                  <p className="text-xs text-[var(--text-secondary)]">
                    No monthly spending target set for {formatMonthLabel(selectedPeriod)}.
                  </p>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setEditingMb(null);
                      setMbModalOpen(true);
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Set Monthly Budget
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  {periodMonthlyBudgets.map((row) => {
                    const mb = row.monthlyBudget;
                    const barPct = Math.min(100, Math.max(0, row.utilizationPercentage));
                    return (
                      <div key={mb.id} className="space-y-2">
                        <div className="flex items-baseline justify-between gap-2 tabular-nums">
                          <span className="text-xs font-medium text-[var(--text-secondary)]">
                            {mb.budgetId
                              ? (budgetsById[mb.budgetId]?.name ?? "Wallet")
                              : `All ${mb.currency} Wallets`}
                          </span>
                          <span className="text-xs font-semibold text-[var(--text-primary)]">
                            {formatMoney(row.actualExpenses, mb.currency)} /{" "}
                            {formatMoney(mb.allocatedAmount, mb.currency)} (
                            {row.utilizationPercentage}%)
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-[var(--surface-subtle)] overflow-hidden">
                          <div
                            className={cn(
                              "h-full rounded-full transition-all",
                              row.isOverBudget ? "bg-[var(--danger)]" : "bg-[var(--accent)]"
                            )}
                            style={{ width: `${barPct}%` }}
                          />
                        </div>
                        <p className="text-xs text-[var(--text-secondary)] tabular-nums">
                          {row.isOverBudget ? (
                            <span className="text-[var(--danger-text)] font-medium">
                              Over by {formatMoney(row.exceededAmount, mb.currency)}
                            </span>
                          ) : (
                            <span>
                              Remaining {formatMoney(row.remainingAmount, mb.currency)}
                            </span>
                          )}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Upcoming Expenses Snapshot */}
            <section className="surface-card p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-[var(--text-secondary)]" aria-hidden="true" />
                  Upcoming Payments ({upcomingExpenses.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab("expenses")}
                  className="text-xs font-semibold text-[var(--accent-text)] hover:underline min-h-[44px] px-2"
                >
                  View all
                </button>
              </div>

              {upcomingExpenses.length === 0 ? (
                <div className="rounded-[14px] bg-[var(--surface-subtle)] p-4 text-center">
                  <p className="text-xs text-[var(--text-secondary)]">
                    No unpaid planned expenses for {activeBudget.name}.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-[var(--border)]">
                  {upcomingExpenses.slice(0, 3).map((exp) => (
                    <li
                      key={exp.id}
                      className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                          {exp.name}
                        </p>
                        <p className="text-xs text-[var(--text-secondary)] tabular-nums">
                          Due {formatShortDate(exp.nextDueDate)} ·{" "}
                          {exp.type === "fixed"
                            ? formatMoney(exp.fixedAmount, activeBudget.currency)
                            : formatMoney(exp.expectedAmount, activeBudget.currency)}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setRecordingExpense(exp)}
                      >
                        Pay
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}

      {/* TAB 2: MONTHLY BUDGET & CATEGORY LIMITS */}
      {activeTab === "budgets" && (
        <div className="space-y-6">
          {/* Monthly Budget Section */}
          <section className="surface-card p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Monthly Budget · {formatMonthLabel(selectedPeriod)}
              </h2>
              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  setEditingMb(null);
                  setMbModalOpen(true);
                }}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                New Monthly Budget
              </Button>
            </div>

            {periodMonthlyBudgets.length === 0 ? (
              <div className="rounded-[14px] bg-[var(--surface-subtle)] p-6 text-center space-y-2">
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  No monthly budget for {formatMonthLabel(selectedPeriod)}
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  Create a monthly budget to monitor spending utilization for this month.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[var(--border)] border-t border-[var(--border)]">
                {periodMonthlyBudgets.map((row) => {
                  const mb = row.monthlyBudget;
                  const barPct = Math.min(100, Math.max(0, row.utilizationPercentage));
                  const scopeLabel = mb.budgetId
                    ? (budgetsById[mb.budgetId]?.name ?? "Wallet")
                    : `All ${mb.currency} Accounts`;
                  return (
                    <div
                      key={mb.id}
                      className="py-4 last:pb-0 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-semibold text-[var(--text-primary)]">
                              {scopeLabel}
                            </p>
                            <span className="rounded-full bg-[var(--surface)] border border-[var(--border)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                              {mb.currency}
                            </span>
                            {row.isOverBudget && (
                              <span className="rounded-full bg-[var(--danger-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--danger-text)]">
                                Exceeded
                              </span>
                            )}
                          </div>
                          {mb.notes && (
                            <p className="text-xs text-[var(--text-muted)] mt-0.5">{mb.notes}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMb(mb);
                              setMbModalOpen(true);
                            }}
                            className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)] transition-colors"
                            aria-label={`Edit ${mb.period} monthly budget`}
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteMonthlyBudget(mb)}
                            className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] text-[var(--text-secondary)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger-text)] transition-colors"
                            aria-label={`Delete ${mb.period} monthly budget`}
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-3 tabular-nums">
                        <div>
                          <p className="text-[11px] text-[var(--text-muted)]">Allocated</p>
                          <p className="text-sm font-bold text-[var(--text-primary)]">
                            {formatMoney(mb.allocatedAmount, mb.currency)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] text-[var(--text-muted)]">Actual Spent</p>
                          <p className="text-sm font-bold text-[var(--text-primary)]">
                            {formatMoney(row.actualExpenses, mb.currency)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] text-[var(--text-muted)]">Remaining</p>
                          <p
                            className={cn(
                              "text-sm font-bold",
                              row.isOverBudget
                                ? "text-[var(--danger-text)]"
                                : "text-[var(--success-text)]"
                            )}
                          >
                            {row.isOverBudget
                              ? `-${formatMoney(row.exceededAmount, mb.currency)}`
                              : formatMoney(row.remainingAmount, mb.currency)}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="h-2 w-full rounded-full bg-[var(--surface)] overflow-hidden">
                          <div
                            className={cn(
                              "h-full rounded-full transition-all",
                              row.isOverBudget ? "bg-[var(--danger)]" : "bg-[var(--accent)]"
                            )}
                            style={{ width: `${barPct}%` }}
                          />
                        </div>
                        <p className="text-right text-[11px] text-[var(--text-secondary)] tabular-nums">
                          {row.utilizationPercentage}% utilized
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {historicalMonthlyBudgets.length > 0 && (
              <div className="pt-3 border-t border-[var(--border)] space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Other Months (Historical)
                </p>
                <div className="divide-y divide-[var(--border)] rounded-[14px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
                  {historicalMonthlyBudgets.map((row) => {
                    const mb = row.monthlyBudget;
                    return (
                      <button
                        key={mb.id}
                        type="button"
                        onClick={() => setSelectedPeriod(mb.period)}
                        className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[var(--surface-subtle)] transition-colors"
                      >
                        <div>
                          <p className="text-sm font-semibold text-[var(--text-primary)]">
                            {formatMonthLabel(mb.period)}
                          </p>
                          <p className="text-xs text-[var(--text-secondary)] tabular-nums">
                            Spent {formatMoney(row.actualExpenses, mb.currency)} of{" "}
                            {formatMoney(mb.allocatedAmount, mb.currency)}
                          </p>
                        </div>
                        <span
                          className={cn(
                            "text-xs font-semibold tabular-nums",
                            row.isOverBudget
                              ? "text-[var(--danger-text)]"
                              : "text-[var(--text-secondary)]"
                          )}
                        >
                          {row.utilizationPercentage}%
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* Category Spending Limits Section */}
          <section className="surface-card p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Category Limits · {formatMonthLabel(selectedPeriod)}
              </h2>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setEditingCl(null);
                  setClModalOpen(true);
                }}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add Category Limit
              </Button>
            </div>

            {periodCategoryLimits.length === 0 ? (
              <div className="rounded-[14px] bg-[var(--surface-subtle)] p-6 text-center space-y-1.5">
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  No category limits for {formatMonthLabel(selectedPeriod)}
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  Add a limit for categories like Food, Transportation, or Shopping.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[var(--border)] border-t border-[var(--border)]">
                {periodCategoryLimits.map((row) => {
                  const cl = row.limit;
                  const barPct = Math.min(100, Math.max(0, row.utilizationPercentage));
                  return (
                    <div
                      key={cl.id}
                      className="py-4 last:pb-0 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                          <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                            {cl.category}
                          </p>
                          {row.status === "exceeded" && (
                            <span className="rounded-full bg-[var(--danger-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--danger-text)]">
                              Exceeded
                            </span>
                          )}
                          {row.status === "warning" && (
                            <span className="rounded-full bg-[var(--warning-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--warning-text)]">
                              Approaching ({cl.warningThreshold}%+)
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCl(cl);
                              setClModalOpen(true);
                            }}
                            className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)] transition-colors"
                            aria-label={`Edit ${cl.category} limit`}
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCategoryLimit(cl)}
                            className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] text-[var(--text-secondary)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger-text)] transition-colors"
                            aria-label={`Delete ${cl.category} limit`}
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs tabular-nums">
                        <span className="text-[var(--text-secondary)]">
                          Spent{" "}
                          <strong className="text-[var(--text-primary)]">
                            {formatMoney(row.actualSpent, cl.currency)}
                          </strong>{" "}
                          of {formatMoney(cl.limitAmount, cl.currency)} ({row.utilizationPercentage}
                          %)
                        </span>
                        <span
                          className={cn(
                            "font-semibold",
                            row.status === "exceeded"
                              ? "text-[var(--danger-text)]"
                              : row.status === "warning"
                                ? "text-[var(--warning-text)]"
                                : "text-[var(--text-secondary)]"
                          )}
                        >
                          {row.remainingAmount < 0
                            ? `Over by ${formatMoney(Math.abs(row.remainingAmount), cl.currency)}`
                            : `${formatMoney(row.remainingAmount, cl.currency)} left`}
                        </span>
                      </div>

                      <div className="h-1.5 w-full rounded-full bg-[var(--surface)] overflow-hidden">
                        <div
                          className={cn(
                            "h-full rounded-full transition-all",
                            row.status === "exceeded"
                              ? "bg-[var(--danger)]"
                              : row.status === "warning"
                                ? "bg-[var(--warning)]"
                                : "bg-[var(--accent)]"
                          )}
                          style={{ width: `${barPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB: SAVINGS GOALS */}
      {activeTab === "goals" && (
        <section className="surface-card p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="section-title flex items-center gap-2">
              <Target className="h-4 w-4 text-[var(--accent-text)]" aria-hidden="true" />
              Savings Goals ({goalCalculations.length})
            </h2>
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                setEditingGoal(null);
                setGoalModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              New Goal
            </Button>
          </div>

          {goalCalculations.length === 0 ? (
            <div className="rounded-[14px] bg-[var(--surface-subtle)] p-6 text-center space-y-2.5">
              <p className="text-sm font-medium text-[var(--text-primary)]">No savings goals yet</p>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setEditingGoal(null);
                  setGoalModalOpen(true);
                }}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Create First Goal
              </Button>
            </div>
          ) : (
            <div className="divide-y divide-[var(--border)] border-t border-[var(--border)]">
              {goalCalculations.map((row) => {
                const { goal } = row;
                const isContributing = contributingGoalId === goal.id;
                return (
                  <div key={goal.id} className="py-4 last:pb-0 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                            {goal.name}
                          </p>
                          <span className="rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                            {goal.currency}
                          </span>
                          {row.isCompleted ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#C0EF00] px-2.5 py-0.5 text-[11px] font-bold text-[#161618]">
                              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                              Goal reached
                            </span>
                          ) : row.progressPercentage >= 75 ? (
                            <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent-text)]">
                              Almost there
                            </span>
                          ) : row.progressPercentage >= 50 ? (
                            <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent-text)]">
                              Halfway there
                            </span>
                          ) : row.progressPercentage >= 25 ? (
                            <span className="rounded-full bg-white/[0.06] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                              Quarter way
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-1 text-xs text-[var(--text-secondary)] tabular-nums">
                          {formatMoney(goal.savedAmount, goal.currency)} of{" "}
                          {formatMoney(goal.targetAmount, goal.currency)} ({row.progressPercentage}%)
                          {goal.targetDate && (
                            <span>
                              {" "}
                              · Target {formatShortDate(goal.targetDate)}
                              {row.daysRemaining !== null && !row.isCompleted
                                ? ` (${row.daysRemaining}d left)`
                                : ""}
                            </span>
                          )}
                        </p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {!row.isCompleted && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setContributingGoalId(isContributing ? null : goal.id);
                              setContributeInput("");
                            }}
                          >
                            + Add
                          </Button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingGoal(goal);
                            setGoalModalOpen(true);
                          }}
                          className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)] transition-colors"
                          aria-label={`Edit ${goal.name}`}
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteGoal(goal)}
                          className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] text-[var(--text-secondary)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger-text)] transition-colors"
                          aria-label={`Delete ${goal.name}`}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="h-2.5 w-full rounded-full bg-[var(--surface-subtle)] overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${row.progressPercentage}%` }}
                          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                          className={cn(
                            "h-full rounded-full",
                            row.isCompleted ? "bg-[#C0EF00]" : "bg-[#935FF0]"
                          )}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[10px] font-semibold tabular-nums text-[var(--text-muted)]">
                        {[25, 50, 75, 100].map((m) => (
                          <span
                            key={m}
                            className={cn(
                              row.progressPercentage >= m && "text-[#C0EF00]"
                            )}
                          >
                            {m}%
                          </span>
                        ))}
                      </div>
                    </div>

                    {isContributing && (
                      <form
                        onSubmit={(e) => handleContributeGoal(goal, e)}
                        className="flex flex-wrap items-center gap-2 pt-1"
                      >
                        <input
                          type="number"
                          inputMode="decimal"
                          step="any"
                          min="0"
                          required
                          autoFocus
                          value={contributeInput}
                          onChange={(e) => setContributeInput(e.target.value)}
                          placeholder={`Amount (${goal.currency})`}
                          aria-label={`Contribution amount for ${goal.name}`}
                          className="flex-1 min-w-[140px] min-h-[44px] rounded-[12px] border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-3.5 text-sm tabular-nums text-[var(--text-primary)]"
                        />
                        <Button type="submit" size="sm" variant="primary">
                          Save
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setContributingGoalId(null)}
                        >
                          Cancel
                        </Button>
                      </form>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: PLANNED EXPENSES (UPCOMING + FIXED & ESTIMATED) */}
      {activeTab === "expenses" && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Planned Expenses · {activeBudget.name} ({budgetExpenses.length})
            </h2>
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                setEditingExpense(null);
                setExpenseModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Planned Expense
            </Button>
          </div>

          {budgetExpenses.length === 0 ? (
            <div className="surface-card p-6 text-center space-y-3">
              <p className="text-sm text-[var(--text-secondary)]">
                No fixed bills or estimated expenses for {activeBudget.name} yet.
              </p>
              <Button
                variant="secondary"
                onClick={() => {
                  setEditingExpense(null);
                  setExpenseModalOpen(true);
                }}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add Planned Expense
              </Button>
            </div>
          ) : (
            <div className="space-y-6">
              {fixedExpenses.length > 0 && (
                <section className="surface-card overflow-hidden">
                  <div className="px-4 sm:px-5 py-3 border-b border-[var(--border)]">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                      Fixed Bills ({fixedExpenses.length})
                    </h3>
                  </div>
                  <div className="divide-y divide-[var(--border)]">
                    {fixedExpenses.map(renderExpenseRow)}
                  </div>
                </section>
              )}

              {estimatedExpenses.length > 0 && (
                <section className="surface-card overflow-hidden">
                  <div className="px-4 sm:px-5 py-3 border-b border-[var(--border)]">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                      Estimated Expenses ({estimatedExpenses.length})
                    </h3>
                  </div>
                  <div className="divide-y divide-[var(--border)]">
                    {estimatedExpenses.map(renderExpenseRow)}
                  </div>
                </section>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: RESERVE & SCENARIOS */}
      {activeTab === "reserve" && (
        <div className="space-y-5">
          {/* Reserve Configuration Panel */}
          <section className="surface-card p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-[var(--text-primary)] flex items-center gap-2">
                <Shield className="h-4 w-4 text-[var(--accent-text)]" aria-hidden="true" />
                Emergency Reserve · {activeBudget.name}
              </h2>
              <div
                role="radiogroup"
                aria-label="Reserve method"
                className="inline-flex rounded-[12px] bg-[var(--surface-subtle)] p-1 border border-[var(--border)]"
              >
                {(
                  [
                    { value: "percentage", label: "Percentage (%)" },
                    { value: "fixed", label: `Fixed (${activeBudget.currency})` },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={currentReserveMethod === opt.value}
                    onClick={() => setReserveMethodDraft(opt.value)}
                    className={cn(
                      "min-h-[44px] rounded-[9px] px-3.5 text-xs font-semibold transition-colors",
                      currentReserveMethod === opt.value
                        ? "bg-[var(--surface-elevated)] text-[var(--text-primary)]"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <form
              onSubmit={handleSaveReserve}
              className="flex flex-col sm:flex-row sm:items-end gap-3"
            >
              {currentReserveMethod === "percentage" ? (
                <div className="flex-1 space-y-1.5">
                  <label
                    htmlFor="planning-reserve-pct"
                    className="block text-xs font-medium text-[var(--text-secondary)]"
                  >
                    Reserve Percentage (0% to 100%)
                  </label>
                  <input
                    id="planning-reserve-pct"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    max="100"
                    step="1"
                    value={currentReservePct}
                    onChange={(e) => setReservePctDraft(e.target.value)}
                    className="w-full min-h-[44px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-3.5 text-sm tabular-nums text-[var(--text-primary)]"
                  />
                </div>
              ) : (
                <div className="flex-1 space-y-1.5">
                  <label
                    htmlFor="planning-reserve-fixed"
                    className="block text-xs font-medium text-[var(--text-secondary)]"
                  >
                    Fixed Reserve Amount ({activeBudget.currency})
                  </label>
                  <input
                    id="planning-reserve-fixed"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="any"
                    value={currentReserveFixed}
                    onChange={(e) => setReserveFixedDraft(e.target.value)}
                    placeholder="150"
                    className="w-full min-h-[44px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-3.5 text-sm tabular-nums text-[var(--text-primary)]"
                  />
                </div>
              )}

              <Button type="submit" variant="primary" disabled={savingReserve}>
                {savingReserve ? "Saving..." : "Save Reserve"}
              </Button>
            </form>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-[var(--border)] divide-y sm:divide-y-0 sm:divide-x divide-[var(--border)]">
              <div className="pt-0 sm:pr-4">
                <p className="eyebrow-label">Available Balance</p>
                <p className="mt-1 text-base sm:text-lg metric-value text-[var(--text-primary)]">
                  {formatMoney(calc.currentBalance, activeBudget.currency)}
                </p>
              </div>
              <div className="pt-3 sm:pt-0 sm:px-4">
                <p className="eyebrow-label">Reserved Funds (High)</p>
                <p className="mt-1 text-base sm:text-lg metric-value text-[var(--accent-text)]">
                  {formatMoney(calc.scenarios.high.reserveAmount, activeBudget.currency)}
                </p>
              </div>
              <div className="pt-3 sm:pt-0 sm:pl-4">
                <p className="eyebrow-label">Spendable Funds (High)</p>
                <p className="mt-1 text-base sm:text-lg metric-value text-[var(--success-text)]">
                  {formatMoney(calc.scenarios.high.spendableAmount, activeBudget.currency)}
                </p>
              </div>
            </div>
          </section>

          {/* Financial Scenarios Panel */}
          <section className="surface-card p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Financial Scenarios
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {SCENARIO_CARDS.map((card) => {
                const res = calc.scenarios[card.key];
                const selected = activeScenario === card.key;
                return (
                  <button
                    key={card.key}
                    type="button"
                    onClick={() => setActiveScenario(card.key)}
                    className={cn(
                      "rounded-[14px] border p-3.5 space-y-1.5 text-left transition-colors",
                      selected
                        ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                        : "border-[var(--border)] bg-[var(--surface-subtle)]/50 hover:border-[var(--border-strong)]"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--text-primary)]">
                        {card.title}
                      </span>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                          card.key === "high"
                            ? "bg-[var(--accent)] text-[#0B0C0F]"
                            : "bg-[var(--surface)] text-[var(--text-secondary)]"
                        )}
                      >
                        {card.tag}
                      </span>
                    </div>
                    <p className="text-lg font-bold text-[var(--text-primary)] tabular-nums">
                      {formatMoney(res.dailyAllowance, activeBudget.currency)}
                      <span className="text-xs font-normal text-[var(--text-secondary)]">
                        {" "}
                        / day
                      </span>
                    </p>
                    {res.isOverBudget ? (
                      <p className="flex items-center gap-1 text-xs font-medium text-[var(--danger-text)] tabular-nums">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        Short by {formatMoney(res.deficitAmount, activeBudget.currency)}
                      </p>
                    ) : (
                      <p className="text-xs text-[var(--text-secondary)] tabular-nums">
                        Spendable {formatMoney(res.spendableAmount, activeBudget.currency)}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="rounded-[14px] bg-[var(--surface-subtle)]/70 px-4 py-3 text-xs text-[var(--text-secondary)] tabular-nums flex flex-wrap items-center justify-between gap-2">
              <span>
                Selected:{" "}
                <strong className="text-[var(--text-primary)] capitalize">
                  {activeScenario === "medium" ? "Expected" : activeScenario}
                </strong>{" "}
                ({SCENARIO_CARDS.find((s) => s.key === activeScenario)?.basis})
              </span>
              <span>
                Daily allowance:{" "}
                <strong className="text-[var(--accent-text)]">
                  {formatMoney(activeScenarioResult.dailyAllowance, activeBudget.currency)} / day
                </strong>
              </span>
            </div>

            <CalculationBreakdown
              calc={calc}
              budgetName={activeBudget.name}
              showDecimals={settings.preferences.showDecimals}
              defaultOpen
            />
          </section>
        </div>
      )}

      {/* Modals */}
      <ExpenseFormModal
        open={expenseModalOpen}
        onClose={() => {
          setExpenseModalOpen(false);
          setEditingExpense(null);
        }}
        budget={activeBudget}
        editingExpense={editingExpense}
      />

      <RecordActualModal
        open={Boolean(recordingExpense)}
        onClose={() => setRecordingExpense(null)}
        budget={activeBudget}
        expense={recordingExpense}
      />

      <MonthlyBudgetModal
        open={mbModalOpen}
        onClose={() => {
          setMbModalOpen(false);
          setEditingMb(null);
        }}
        budgets={budgets}
        defaultPeriod={selectedPeriod}
        defaultCurrency={activeBudget.currency}
        editingBudget={editingMb}
      />

      <CategoryLimitModal
        open={clModalOpen}
        onClose={() => {
          setClModalOpen(false);
          setEditingCl(null);
        }}
        defaultPeriod={selectedPeriod}
        defaultCurrency={activeBudget.currency}
        editingLimit={editingCl}
      />

      <SavingsGoalModal
        open={goalModalOpen}
        onClose={() => {
          setGoalModalOpen(false);
          setEditingGoal(null);
        }}
        defaultCurrency={activeBudget.currency}
        editingGoal={editingGoal}
      />
    </div>
  );
}

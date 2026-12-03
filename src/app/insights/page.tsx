"use client";

import * as React from "react";
import Link from "next/link";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3, FileText } from "lucide-react";
import { useDailywiseData } from "@/hooks/useDailywiseData";
import { formatMoney, fromMinorUnits, getMinorUnitFactor } from "@/lib/currency";
import { formatShortDate, getTodayISO } from "@/lib/date";
import { EmptyState, LoadingState } from "@/components/ui/States";
import { Button } from "@/components/ui/Button";
import { CustomSelect } from "@/components/ui/Select";
import { MonthlyReportModal } from "@/components/reports/MonthlyReportModal";
import { cn } from "@/lib/utils";

type InsightsPeriod = "this_month" | "last_month" | "this_year" | "all";

function getMonthBounds(offsetMonths: number, todayISO: string): { from: string; to: string } {
  const [y, m] = todayISO.split("-").map(Number);
  const start = new Date(Date.UTC(y, m - 1 + offsetMonths, 1));
  const end = new Date(Date.UTC(y, m + offsetMonths, 0));
  const iso = (d: Date) =>
    `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(
      d.getUTCDate()
    ).padStart(2, "0")}`;
  return { from: iso(start), to: iso(end) };
}

function formatChartDateLabel(isoDate: string, currentYear: string): string {
  const short = formatShortDate(isoDate);
  const year = isoDate.slice(0, 4);
  return year !== currentYear ? `${short} '${year.slice(2)}` : short;
}

export default function InsightsPage() {
  const { isLoading, activeBudgets, budgets, expenses, transactions, calculationsById, settings } =
    useDailywiseData();

  const [selectedBudgetId, setSelectedBudgetId] = React.useState<string>("");
  const [period, setPeriod] = React.useState<InsightsPeriod>("all");
  const [reportModalOpen, setReportModalOpen] = React.useState(false);

  if (isLoading) {
    return (
      <div className="max-w-[920px] mx-auto space-y-6">
        <h1 className="page-title">Insights</h1>
        <LoadingState label="Loading insights..." />
      </div>
    );
  }

  const selectableBudgets = activeBudgets.length > 0 ? activeBudgets : budgets;
  const budget =
    selectableBudgets.find((b) => b.id === selectedBudgetId) ??
    selectableBudgets.find((b) => b.isDefault) ??
    selectableBudgets[0];
  const calc = budget ? calculationsById[budget.id] : undefined;

  if (!budget || !calc) {
    return (
      <div className="max-w-[920px] mx-auto space-y-6">
        <h1 className="page-title">Insights</h1>
        <EmptyState
          icon={<BarChart3 className="h-6 w-6" aria-hidden="true" />}
          title="No wallet data yet"
          description="Create a wallet card to view spending breakdowns."
          action={
            <Link
              href="/"
              className="inline-flex items-center justify-center min-h-[44px] rounded-[14px] bg-[var(--text-primary)] text-[var(--bg)] px-5 text-sm font-semibold"
            >
              Go to Wallet
            </Link>
          }
        />
      </div>
    );
  }

  const today = getTodayISO();
  const currentYear = today.slice(0, 4);

  const allAccountTx = transactions.filter((t) => t.budgetId === budget.id);
  const periodTx = allAccountTx.filter((t) => {
    if (period === "all") return true;
    if (period === "this_month") {
      const { from, to } = getMonthBounds(0, today);
      return t.date >= from && t.date <= to;
    }
    if (period === "last_month") {
      const { from, to } = getMonthBounds(-1, today);
      return t.date >= from && t.date <= to;
    }
    return t.date.startsWith(currentYear);
  });

  // Cash flow strictly excludes inter-account transfers
  let periodIncome = 0;
  let periodExpenses = 0;
  for (const tx of periodTx) {
    if (tx.type === "income") {
      periodIncome += tx.amount;
    } else {
      periodExpenses += tx.amount;
    }
  }
  const netCashFlow = periodIncome - periodExpenses;

  const expenseTx = periodTx.filter((t) => t.type !== "income");
  const budgetExp = expenses.filter((e) => e.budgetId === budget.id && e.type === "estimated");

  // Spending by category
  const categoryTotalsMap = new Map<string, number>();
  for (const tx of expenseTx) {
    categoryTotalsMap.set(tx.category, (categoryTotalsMap.get(tx.category) ?? 0) + tx.amount);
  }
  const categoryData = Array.from(categoryTotalsMap.entries())
    .map(([category, minor]) => ({
      category,
      minor,
      major: fromMinorUnits(minor, budget.currency),
    }))
    .sort((a, b) => b.minor - a.minor);

  // Spending history by date (chronological ISO sort, year suffix shown for prior years)
  const dateTotalsMap = new Map<string, number>();
  for (const tx of expenseTx) {
    dateTotalsMap.set(tx.date, (dateTotalsMap.get(tx.date) ?? 0) + tx.amount);
  }
  const historyData = Array.from(dateTotalsMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([isoDate, minor]) => ({
      isoDate,
      date: formatChartDateLabel(isoDate, currentYear),
      minor,
      major: fromMinorUnits(minor, budget.currency),
    }));

  // Estimated vs actual comparison
  const estVsActual = budgetExp.map((exp) => {
    const expectedForCompleted = exp.expectedAmount * exp.completedOccurrences;
    const maxForCompleted = exp.maximumAmount * exp.completedOccurrences;
    return {
      id: exp.id,
      name: exp.name,
      completed: exp.completedOccurrences,
      total: exp.totalOccurrences,
      expectedMinor: expectedForCompleted,
      maxMinor: maxForCompleted,
      actualMinor: exp.actualAmount,
      varianceMinor: exp.actualAmount - expectedForCompleted,
    };
  });

  const minorFactor = getMinorUnitFactor(budget.currency);
  const fmt = (minor: number) =>
    formatMoney(minor, budget.currency, {
      numberFormat: settings.preferences.numberFormat,
      showDecimals:
        settings.preferences.showDecimals || (minorFactor > 1 && minor % minorFactor !== 0),
    });

  const totalAccountFunds = Math.max(
    0,
    calc.initialBudget + calc.totalIncome + calc.transfersIn - calc.transfersOut
  );

  return (
    <div className="max-w-[920px] mx-auto space-y-6">
      <header className="space-y-4">
        <h1 className="page-title">Insights</h1>

        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="min-w-[190px] flex-1 sm:flex-none sm:w-64">
            <label htmlFor="insights-budget" className="sr-only">
              Select account for insights
            </label>
            <CustomSelect
              id="insights-budget"
              ariaLabel="Select account for insights"
              value={budget.id}
              onChange={(val) => setSelectedBudgetId(val)}
              options={selectableBudgets.map((b) => ({
                value: b.id,
                label: b.name,
                sublabel: b.currency,
              }))}
            />
          </div>

          <Button variant="secondary" size="sm" onClick={() => setReportModalOpen(true)}>
            <FileText className="h-4 w-4" aria-hidden="true" />
            <span>Statements PDF</span>
          </Button>
        </div>
      </header>

      {/* Period Filter Tabs */}
      <div
        role="tablist"
        aria-label="Filter insights by period"
        className="no-scrollbar flex items-center gap-1 overflow-x-auto rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-1"
      >
        {(
          [
            { id: "all", label: "All Time" },
            { id: "this_month", label: "This Month" },
            { id: "last_month", label: "Last Month" },
            { id: "this_year", label: "This Year" },
          ] as const
        ).map((item, idx, arr) => {
          const active = period === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              tabIndex={active ? 0 : -1}
              onClick={() => setPeriod(item.id)}
              onKeyDown={(e) => {
                if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                  e.preventDefault();
                  const nextIdx =
                    e.key === "ArrowRight"
                      ? (idx + 1) % arr.length
                      : (idx - 1 + arr.length) % arr.length;
                  setPeriod(arr[nextIdx].id);
                  const tabs = e.currentTarget.parentElement?.querySelectorAll<HTMLElement>('[role="tab"]');
                  tabs?.[nextIdx]?.focus();
                }
              }}
              className={cn(
                "min-h-[44px] shrink-0 sm:flex-1 rounded-[12px] px-3 text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors",
                active
                  ? "bg-[var(--surface-elevated)] text-[var(--text-primary)] border border-[var(--border-strong)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent"
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Period Cash Flow Strip */}
      <section
        aria-label="Period cash flow summary"
        className="surface-card p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border)]"
      >
        <div className="pt-0 sm:pr-4">
          <p className="eyebrow-label">Period Income</p>
          <p className="mt-1.5 text-xl sm:text-2xl metric-value whitespace-nowrap text-[var(--success-text)]">
            +{fmt(periodIncome)}
          </p>
        </div>
        <div className="pt-3 sm:pt-0 sm:px-4">
          <p className="eyebrow-label">Period Expenses</p>
          <p className="mt-1.5 text-xl sm:text-2xl metric-value whitespace-nowrap text-[var(--text-primary)]">
            -{fmt(periodExpenses)}
          </p>
        </div>
        <div className="pt-3 sm:pt-0 sm:pl-4">
          <p className="eyebrow-label">Net Cash Flow</p>
          <p
            className={cn(
              "mt-1.5 text-xl sm:text-2xl metric-value whitespace-nowrap",
              netCashFlow >= 0 ? "text-[var(--success-text)]" : "text-[var(--danger-text)]"
            )}
          >
            {netCashFlow >= 0 ? "+" : "-"}
            {fmt(Math.abs(netCashFlow))}
          </p>
        </div>
      </section>

      {/* Account Health & Capacity */}
      <section
        aria-label="Budget utilization and remaining capacity"
        className="grid grid-cols-1 sm:grid-cols-3 gap-4"
      >
        <div className="surface-card p-5">
          <p className="eyebrow-label">Account Utilization</p>
          <p className="mt-1.5 text-2xl sm:text-[28px] metric-value whitespace-nowrap text-[var(--text-primary)]">
            {calc.utilizationPercentage}%
          </p>
          <p className="mt-1.5 text-xs text-[var(--text-secondary)] tabular-nums">
            {fmt(calc.actualExpenses)} spent of {fmt(totalAccountFunds)}
          </p>
        </div>

        <div className="surface-card p-5">
          <p className="eyebrow-label">Safe Spending Capacity</p>
          <p className="mt-1.5 text-2xl sm:text-[28px] metric-value whitespace-nowrap text-[var(--accent-text)]">
            {fmt(calc.scenarios.high.spendableAmount)}
          </p>
          <p className="mt-1.5 text-xs text-[var(--text-secondary)] tabular-nums">
            {calc.remainingSpendingDays} active days left
          </p>
        </div>

        <div className="surface-card p-5">
          <p className="eyebrow-label">Protected Reserve</p>
          <p className="mt-1.5 text-2xl sm:text-[28px] metric-value whitespace-nowrap text-[var(--success-text)]">
            {fmt(calc.scenarios.high.reserveAmount)}
          </p>
          <p className="mt-1.5 text-xs text-[var(--text-secondary)] tabular-nums">
            Balance: {fmt(calc.currentBalance)}
          </p>
        </div>
      </section>

      {/* Charts: Spending by Category & Daily History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="surface-card p-5 sm:p-6">
          <h2 className="section-title">Spending by Category</h2>

          {categoryData.length === 0 ? (
            <p className="mt-6 rounded-[14px] bg-[var(--surface-subtle)] p-6 text-center text-sm text-[var(--text-secondary)]">
              No recorded expenses in this period for {budget.name}.
            </p>
          ) : (
            <div className="mt-5 space-y-4">
              <div
                style={{ height: `${Math.max(180, categoryData.length * 40)}px` }}
                className="w-full"
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={categoryData}
                    layout="vertical"
                    margin={{ top: 4, right: 12, left: 4, bottom: 4 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="var(--border)"
                      horizontal={false}
                    />
                    <XAxis
                      type="number"
                      tick={{ fontSize: 11, fill: "var(--text-secondary)" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="category"
                      width={106}
                      tick={{ fontSize: 12, fill: "var(--text-primary)" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: "rgba(255, 255, 255, 0.05)" }}
                      contentStyle={{
                        backgroundColor: "var(--surface-elevated)",
                        borderColor: "var(--border-strong)",
                        borderRadius: "12px",
                        fontSize: "12px",
                        color: "var(--text-primary)",
                      }}
                      formatter={(val) => [
                        `${budget.currency} ${Number(val).toLocaleString()}`,
                        "Spent",
                      ]}
                    />
                    <Bar
                      dataKey="major"
                      fill="var(--accent)"
                      radius={[0, 8, 8, 0]}
                      maxBarSize={24}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <ul className="divide-y divide-[var(--border)] text-sm">
                {categoryData.map((row) => {
                  const pct =
                    periodExpenses > 0 ? Math.round((row.minor / periodExpenses) * 100) : 0;
                  return (
                    <li
                      key={row.category}
                      className="py-2 flex items-center justify-between gap-2"
                    >
                      <span className="font-medium text-[var(--text-primary)]">{row.category}</span>
                      <span className="tabular-nums text-[var(--text-secondary)]">
                        <strong className="text-[var(--text-primary)]">{fmt(row.minor)}</strong> (
                        {pct}%)
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </section>

        <section className="surface-card p-5 sm:p-6">
          <h2 className="section-title">Daily Spending Timeline</h2>

          {historyData.length === 0 ? (
            <p className="mt-6 rounded-[14px] bg-[var(--surface-subtle)] p-6 text-center text-sm text-[var(--text-secondary)]">
              No daily spending history in this period for {budget.name}.
            </p>
          ) : (
            <div className="mt-5 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={historyData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 11, fill: "var(--text-secondary)" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "var(--text-secondary)" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: "rgba(255, 255, 255, 0.05)" }}
                    contentStyle={{
                      backgroundColor: "var(--surface-elevated)",
                      borderColor: "var(--border-strong)",
                      borderRadius: "12px",
                      fontSize: "12px",
                      color: "var(--text-primary)",
                    }}
                    formatter={(val) => [
                      `${budget.currency} ${Number(val).toLocaleString()}`,
                      "Spent",
                    ]}
                  />
                  <Bar dataKey="major" fill="var(--success)" radius={[8, 8, 0, 0]} maxBarSize={40} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      {/* Estimated vs Actual Expenses */}
      <section className="surface-card p-5 sm:p-6">
        <h2 className="section-title">Estimated vs Actual Expenses</h2>

        {estVsActual.length === 0 ? (
          <p className="mt-4 rounded-[14px] bg-[var(--surface-subtle)] p-5 text-center text-sm text-[var(--text-secondary)]">
            No estimated expenses configured for {budget.name}.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-[var(--border)] text-xs font-semibold text-[var(--text-secondary)] whitespace-nowrap">
                  <th className="py-2.5 pr-4">Expense</th>
                  <th className="py-2.5 px-3">Progress</th>
                  <th className="py-2.5 px-3 text-right">Expected (to date)</th>
                  <th className="py-2.5 px-3 text-right">Actual Paid</th>
                  <th className="py-2.5 pl-3 text-right">Difference</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)] tabular-nums whitespace-nowrap">
                {estVsActual.map((row) => (
                  <tr key={row.id}>
                    <td className="py-3 pr-4 font-semibold text-[var(--text-primary)]">
                      {row.name}
                    </td>
                    <td className="py-3 px-3 text-xs text-[var(--text-secondary)]">
                      {row.completed} / {row.total} recorded
                    </td>
                    <td className="py-3 px-3 text-right text-[var(--text-secondary)]">
                      {row.completed > 0 ? fmt(row.expectedMinor) : "Pending"}
                    </td>
                    <td className="py-3 px-3 text-right font-semibold text-[var(--text-primary)]">
                      {fmt(row.actualMinor)}
                    </td>
                    <td
                      className={cn(
                        "py-3 pl-3 text-right font-semibold",
                        row.completed === 0
                          ? "text-[var(--text-secondary)]"
                          : row.varianceMinor <= 0
                            ? "text-[var(--success-text)]"
                            : "text-[var(--danger-text)]"
                      )}
                    >
                      {row.completed === 0
                        ? "0"
                        : row.varianceMinor <= 0
                          ? `Saved ${fmt(Math.abs(row.varianceMinor))}`
                          : `Over ${fmt(row.varianceMinor)}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <MonthlyReportModal
        open={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
      />
    </div>
  );
}

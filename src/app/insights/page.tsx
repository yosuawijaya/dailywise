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
import { BarChart3 } from "lucide-react";
import { useDailywiseData } from "@/hooks/useDailywiseData";
import { formatMoney, fromMinorUnits } from "@/lib/currency";
import { formatShortDate } from "@/lib/date";
import { EmptyState, LoadingState } from "@/components/ui/States";
import { CustomSelect } from "@/components/ui/Select";
import { cn } from "@/lib/utils";

export default function InsightsPage() {
  const { isLoading, activeBudgets, budgets, expenses, transactions, calculationsById, settings } =
    useDailywiseData();

  const [selectedBudgetId, setSelectedBudgetId] = React.useState<string>("");

  if (isLoading) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Insights</h1>
        <LoadingState label="Calculating financial summaries..." />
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
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Insights</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Track category spending, budget utilization, and estimated versus actual expenses.
          </p>
        </div>
        <EmptyState
          icon={<BarChart3 className="h-6 w-6" aria-hidden="true" />}
          title="Create a budget to view insights"
          description="Once you have a budget and recorded spending, Insights will summarize your category breakdown and estimated vs actual accuracy."
          action={
            <Link
              href="/"
              className="inline-flex items-center justify-center min-h-[44px] rounded-[14px] bg-[var(--text-primary)] text-[var(--surface)] px-5 text-sm font-semibold"
            >
              Go to Wallet
            </Link>
          }
        />
      </div>
    );
  }

  const budgetTx = transactions.filter((t) => t.budgetId === budget.id && t.type !== "income");
  const budgetExp = expenses.filter((e) => e.budgetId === budget.id && e.type === "estimated");

  // Spending by category
  const categoryTotalsMap = new Map<string, number>();
  for (const tx of budgetTx) {
    categoryTotalsMap.set(tx.category, (categoryTotalsMap.get(tx.category) ?? 0) + tx.amount);
  }
  const categoryData = Array.from(categoryTotalsMap.entries())
    .map(([category, minor]) => ({
      category,
      minor,
      major: fromMinorUnits(minor, budget.currency),
    }))
    .sort((a, b) => b.minor - a.minor);

  // Spending history by date
  const dateTotalsMap = new Map<string, number>();
  for (const tx of budgetTx) {
    dateTotalsMap.set(tx.date, (dateTotalsMap.get(tx.date) ?? 0) + tx.amount);
  }
  const historyData = Array.from(dateTotalsMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, minor]) => ({
      date: formatShortDate(date),
      minor,
      major: fromMinorUnits(minor, budget.currency),
    }));

  // Estimated vs actual comparison (for estimated expenses that have recorded actuals)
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

  const fmt = (minor: number) =>
    formatMoney(minor, budget.currency, {
      numberFormat: settings.preferences.numberFormat,
      showDecimals: settings.preferences.showDecimals || minor % 100 !== 0,
    });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            Insights
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Clear summaries per budget so currencies are never mixed.
          </p>
        </div>

        <div className="w-full sm:w-64">
          <label htmlFor="insights-budget" className="sr-only">
            Select budget for insights
          </label>
          <CustomSelect
            id="insights-budget"
            ariaLabel="Select budget for insights"
            value={budget.id}
            onChange={(val) => setSelectedBudgetId(val)}
            options={selectableBudgets.map((b) => ({
              value: b.id,
              label: b.name,
              sublabel: b.currency,
            }))}
          />
        </div>
      </div>

      {/* Utilization & Remaining Spending Capacity */}
      <section aria-label="Budget utilization and remaining capacity" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="surface-card p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
            Budget Utilization
          </p>
          <p className="mt-1.5 text-3xl font-bold tabular-nums text-[var(--text-primary)]">
            {calc.utilizationPercentage}%
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)] tabular-nums">
            {fmt(calc.actualExpenses)} spent of {fmt(calc.initialBudget + calc.totalIncome)}
          </p>
        </div>

        <div className="surface-card p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
            Safe Spending Capacity
          </p>
          <p className="mt-1.5 text-3xl font-bold tabular-nums text-[var(--accent-text)]">
            {fmt(calc.scenarios.high.spendableAmount)}
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            After upcoming High obligations & {calc.reservePercentage}% reserve
          </p>
        </div>

        <div className="surface-card p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
            Protected Reserve
          </p>
          <p className="mt-1.5 text-3xl font-bold tabular-nums text-[var(--success-text)]">
            {fmt(calc.scenarios.high.reserveAmount)}
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)] tabular-nums">
            Reserve used so far: {fmt(calc.reserveUsedAmount)}
          </p>
        </div>
      </section>

      {/* Charts: Spending by Category & Spending History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="surface-card p-5 sm:p-6">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Where has {budget.name} been spent?
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            Actual spending grouped by category ({budget.currency})
          </p>

          {categoryData.length === 0 ? (
            <p className="mt-6 rounded-[14px] bg-[var(--surface-subtle)] p-6 text-center text-sm text-[var(--text-secondary)]">
              Record transactions in {budget.name} to see category totals.
            </p>
          ) : (
            <div className="mt-5 space-y-4">
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={categoryData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                    <XAxis
                      dataKey="category"
                      tick={{ fontSize: 12, fill: "var(--text-secondary)" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 12, fill: "var(--text-secondary)" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "var(--surface)",
                        borderColor: "var(--border)",
                        borderRadius: "12px",
                        fontSize: "12px",
                        color: "var(--text-primary)",
                      }}
                      formatter={(val) => [`${budget.currency} ${Number(val).toLocaleString()}`, "Spent"]}
                    />
                    <Bar dataKey="major" fill="var(--accent)" radius={[8, 8, 0, 0]} maxBarSize={44} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <ul className="divide-y divide-[var(--border)] text-sm">
                {categoryData.map((row) => {
                  const pct =
                    calc.actualExpenses > 0
                      ? Math.round((row.minor / calc.actualExpenses) * 100)
                      : 0;
                  return (
                    <li key={row.category} className="py-2 flex items-center justify-between gap-2">
                      <span className="font-medium text-[var(--text-primary)]">{row.category}</span>
                      <span className="tabular-nums text-[var(--text-secondary)]">
                        <strong className="text-[var(--text-primary)]">{fmt(row.minor)}</strong> ({pct}%)
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </section>

        <section className="surface-card p-5 sm:p-6">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            How much was spent each day?
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            Daily recorded spending history ({budget.currency})
          </p>

          {historyData.length === 0 ? (
            <p className="mt-6 rounded-[14px] bg-[var(--surface-subtle)] p-6 text-center text-sm text-[var(--text-secondary)]">
              No daily spending history yet for {budget.name}.
            </p>
          ) : (
            <div className="mt-5 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={historyData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 12, fill: "var(--text-secondary)" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 12, fill: "var(--text-secondary)" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--surface)",
                      borderColor: "var(--border)",
                      borderRadius: "12px",
                      fontSize: "12px",
                      color: "var(--text-primary)",
                    }}
                    formatter={(val) => [`${budget.currency} ${Number(val).toLocaleString()}`, "Spent"]}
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
        <h2 className="text-base font-semibold text-[var(--text-primary)]">
          Estimated vs Actual Expenses
        </h2>
        <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
          Compares your expected estimates against actual amounts recorded so far.
        </p>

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
                    <td className="py-3 pr-4 font-semibold text-[var(--text-primary)]">{row.name}</td>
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
    </div>
  );
}

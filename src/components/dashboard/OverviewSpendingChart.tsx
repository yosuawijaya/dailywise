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
import type { Budget, Transaction, TransactionCategory } from "@/types/domain";
import { formatMoney, fromMinorUnits } from "@/lib/currency";
import { formatShortDate } from "@/lib/date";
import { cn } from "@/lib/utils";

interface OverviewSpendingChartProps {
  budget: Budget;
  transactions: Transaction[];
  fmtPref: { numberFormat: "standard" | "compact"; showDecimals: boolean };
}

type ChartMode = "daily" | "category";

export function OverviewSpendingChart({
  budget,
  transactions,
  fmtPref,
}: OverviewSpendingChartProps) {
  const [mode, setMode] = React.useState<ChartMode>("daily");

  const budgetTransactions = React.useMemo(
    () => transactions.filter((t) => t.budgetId === budget.id && t.type !== "income"),
    [transactions, budget.id]
  );

  const dailyData = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of budgetTransactions) {
      map.set(tx.date, (map.get(tx.date) ?? 0) + tx.amount);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-14)
      .map(([date, minor]) => ({
        label: formatShortDate(date),
        minor,
        major: fromMinorUnits(minor, budget.currency),
      }));
  }, [budgetTransactions, budget.currency]);

  const categoryData = React.useMemo(() => {
    const map = new Map<TransactionCategory, number>();
    for (const tx of budgetTransactions) {
      map.set(tx.category, (map.get(tx.category) ?? 0) + tx.amount);
    }
    return Array.from(map.entries())
      .map(([category, minor]) => ({
        label: category,
        minor,
        major: fromMinorUnits(minor, budget.currency),
      }))
      .sort((a, b) => b.minor - a.minor);
  }, [budgetTransactions, budget.currency]);

  const chartData = mode === "daily" ? dailyData : categoryData;
  const barColor = mode === "daily" ? "var(--accent)" : "var(--success)";

  return (
    <section aria-label="Spending overview chart" className="surface-card p-5 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            {mode === "daily"
              ? `How much did you spend each day in ${budget.name}?`
              : `Which categories take the most from ${budget.name}?`}
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            {mode === "daily"
              ? `Latest recorded spending days (${budget.currency})`
              : `Recorded spending grouped by category (${budget.currency})`}
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-center">
          <div
            className="inline-flex rounded-[12px] bg-[var(--surface-subtle)] p-1 border border-[var(--border)]"
            role="tablist"
            aria-label="Spending chart view"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "daily"}
              onClick={() => setMode("daily")}
              className={cn(
                "min-h-[44px] rounded-[9px] px-3 text-xs font-semibold transition-colors",
                mode === "daily"
                  ? "bg-[var(--surface)] text-[var(--text-primary)] shadow-[0_1px_2px_rgba(23,25,30,0.06)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              )}
            >
              Daily
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "category"}
              onClick={() => setMode("category")}
              className={cn(
                "min-h-[44px] rounded-[9px] px-3 text-xs font-semibold transition-colors",
                mode === "category"
                  ? "bg-[var(--surface)] text-[var(--text-primary)] shadow-[0_1px_2px_rgba(23,25,30,0.06)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              )}
            >
              By Category
            </button>
          </div>
          <Link
            href="/insights"
            className="hidden sm:inline-flex items-center min-h-[44px] px-2 text-xs font-semibold text-[var(--accent-text)] hover:underline underline-offset-4 whitespace-nowrap"
          >
            Full insights
          </Link>
        </div>
      </div>

      {chartData.length === 0 ? (
        <div className="rounded-[16px] bg-[var(--surface-subtle)] p-6 text-center">
          <p className="text-sm font-medium text-[var(--text-primary)]">
            No spending chart data yet
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Record your first transaction in {budget.name} to visualize daily spending and category
            breakdown here.
          </p>
        </div>
      ) : (
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis
                dataKey="label"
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
                formatter={(_val, _name, item) => [
                  formatMoney(item.payload.minor, budget.currency, fmtPref),
                  "Spent",
                ]}
              />
              <Bar dataKey="major" fill={barColor} radius={[8, 8, 0, 0]} maxBarSize={42} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

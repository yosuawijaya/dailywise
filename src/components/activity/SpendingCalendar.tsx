"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Transaction } from "@/types/domain";

interface SpendingCalendarProps {
  transactions: Transaction[];
  selectedDate: string | null;
  onSelectDate: (isoDate: string | null) => void;
}

const WEEKDAY_HEADERS = ["M", "T", "W", "T", "F", "S", "S"] as const;

function shiftYearMonth(ym: string, delta: number): string {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

function formatMonthHeading(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function SpendingCalendar({
  transactions,
  selectedDate,
  onSelectDate,
}: SpendingCalendarProps) {
  const initialMonth = React.useMemo(() => {
    if (selectedDate && selectedDate.length >= 7) return selectedDate.slice(0, 7);
    const latest = transactions[0]?.date;
    if (latest && latest.length >= 7) return latest.slice(0, 7);
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  }, [selectedDate, transactions]);

  const [month, setMonth] = React.useState(initialMonth);

  const dayStats = React.useMemo(() => {
    const map = new Map<string, { expense: number; income: number; count: number }>();
    for (const tx of transactions) {
      if (!tx.date.startsWith(month)) continue;
      const cur = map.get(tx.date) ?? { expense: 0, income: 0, count: 0 };
      if (tx.type === "income") cur.income += tx.amount;
      else cur.expense += tx.amount;
      cur.count += 1;
      map.set(tx.date, cur);
    }
    return map;
  }, [transactions, month]);

  const [yearNum, monthNum] = month.split("-").map(Number);
  const firstDayOfMonth = new Date(Date.UTC(yearNum, monthNum - 1, 1));
  // Convert Sunday=0..Saturday=6 into Monday=0..Sunday=6
  const leadingBlanks = (firstDayOfMonth.getUTCDay() + 6) % 7;
  const daysInMonth = new Date(Date.UTC(yearNum, monthNum, 0)).getUTCDate();

  const cells: Array<string | null> = [
    ...Array(leadingBlanks).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => {
      const day = String(i + 1).padStart(2, "0");
      return `${month}-${day}`;
    }),
  ];

  return (
    <section
      aria-label="Spending calendar"
      className="surface-card p-4 sm:p-5 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-sm sm:text-base font-bold text-white">
          {formatMonthHeading(month)}
        </h2>
        <div className="flex items-center gap-1">
          {selectedDate && (
            <button
              type="button"
              onClick={() => onSelectDate(null)}
              className="min-h-[44px] rounded-full px-3 text-xs font-semibold text-[#C2A3FF] hover:bg-white/[0.05] transition-colors"
            >
              Clear day
            </button>
          )}
          <button
            type="button"
            onClick={() => setMonth((m) => shiftYearMonth(m, -1))}
            aria-label="Previous calendar month"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text-secondary)] hover:text-white transition-colors"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setMonth((m) => shiftYearMonth(m, 1))}
            aria-label="Next calendar month"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text-secondary)] hover:text-white transition-colors"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEKDAY_HEADERS.map((label, idx) => (
          <span
            key={`${label}-${idx}`}
            className="py-1 text-[11px] font-semibold text-[var(--text-muted)]"
          >
            {label}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {cells.map((iso, idx) => {
          if (!iso) {
            return <span key={`blank-${idx}`} className="h-11" aria-hidden="true" />;
          }
          const stats = dayStats.get(iso);
          const dayNumber = Number(iso.slice(8, 10));
          const isSelected = selectedDate === iso;
          const hasActivity = Boolean(stats && stats.count > 0);
          return (
            <button
              key={iso}
              type="button"
              onClick={() => onSelectDate(isSelected ? null : iso)}
              aria-pressed={isSelected}
              aria-label={`${iso}${hasActivity ? `, ${stats?.count} transactions` : ""}`}
              className={cn(
                "flex flex-col items-center justify-center gap-1 h-11 rounded-[12px] text-xs font-semibold tabular-nums transition-all",
                isSelected
                  ? "bg-[#C0EF00] text-[#161618] font-bold"
                  : hasActivity
                    ? "bg-[var(--surface-subtle)] text-white hover:bg-[var(--surface-elevated)]"
                    : "text-[var(--text-muted)] hover:bg-white/[0.04] hover:text-white"
              )}
            >
              <span>{dayNumber}</span>
              <span className="flex items-center gap-0.5 h-1.5">
                {stats && stats.expense > 0 && (
                  <span
                    className={cn(
                      "h-1.5 w-1.5 rounded-full",
                      isSelected ? "bg-[#161618]" : "bg-[#935FF0]"
                    )}
                    aria-hidden="true"
                  />
                )}
                {stats && stats.income > 0 && (
                  <span
                    className={cn(
                      "h-1.5 w-1.5 rounded-full",
                      isSelected ? "bg-[#161618]" : "bg-[#C0EF00]"
                    )}
                    aria-hidden="true"
                  />
                )}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between pt-1 text-[11px] text-[var(--text-muted)]">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#935FF0]" aria-hidden="true" />
            Expense
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#C0EF00]" aria-hidden="true" />
            Income
          </span>
        </div>
        <span>Tap a date to filter</span>
      </div>
    </section>
  );
}

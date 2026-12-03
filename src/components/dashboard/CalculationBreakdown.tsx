"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, ShieldCheck } from "lucide-react";
import type { BudgetCalculation, ScenarioKey } from "@/types/domain";
import { formatMoney, getMinorUnitFactor } from "@/lib/currency";
import { cn } from "@/lib/utils";

interface CalculationBreakdownProps {
  calc: BudgetCalculation;
  budgetName: string;
  showDecimals?: boolean;
  defaultOpen?: boolean;
}

const SCENARIO_META: Record<
  ScenarioKey,
  { label: string; subtitle: string; badge: string }
> = {
  high: {
    label: "High (Safe)",
    subtitle: "Uses maximum estimated expenses",
    badge: "Default safe basis",
  },
  medium: {
    label: "Medium (Flexible)",
    subtitle: "Uses expected estimated expenses",
    badge: "Expected",
  },
  low: {
    label: "Low (Optimistic)",
    subtitle: "Uses minimum estimated expenses",
    badge: "Best case",
  },
};

export function CalculationBreakdown({
  calc,
  showDecimals = false,
  defaultOpen = false,
}: CalculationBreakdownProps) {
  const [open, setOpen] = React.useState(defaultOpen);
  const [activeScenario, setActiveScenario] = React.useState<ScenarioKey>("high");

  const sc = calc.scenarios[activeScenario];
  const minorFactor = getMinorUnitFactor(calc.currency);
  const fmt = (minor: number) =>
    formatMoney(minor, calc.currency, {
      showDecimals: showDecimals || (minorFactor > 1 && minor % minorFactor !== 0),
    });

  return (
    <div className="border-t border-[var(--border)] pt-4 mt-5">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full min-h-[44px] flex items-center justify-between gap-3 py-1.5 text-left text-sm font-semibold text-[var(--accent-text)] hover:opacity-85 transition-opacity"
      >
        <span className="inline-flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Calculation Breakdown</span>
        </span>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 transition-transform duration-200",
            open && "rotate-180"
          )}
          aria-hidden="true"
        />
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="mt-4 space-y-4">
          <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Calculation scenario">
            {(["high", "medium", "low"] as ScenarioKey[]).map((key) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={activeScenario === key}
                onClick={() => setActiveScenario(key)}
                className={cn(
                  "min-h-[44px] rounded-[11px] px-3.5 text-xs font-semibold border transition-colors",
                  activeScenario === key
                    ? "bg-[var(--text-primary)] text-[var(--surface)] border-transparent"
                    : "bg-[var(--surface)] text-[var(--text-secondary)] border-[var(--border-strong)] hover:bg-[var(--surface-subtle)]"
                )}
              >
                {SCENARIO_META[key].label}
              </button>
            ))}
          </div>

          <div className="rounded-[16px] bg-[var(--surface-subtle)] p-4 text-sm space-y-2.5">
            <dl className="space-y-2 tabular-nums">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-[var(--text-secondary)]">Total initial budget (B)</dt>
                <dd className="font-semibold text-[var(--text-primary)]">{fmt(calc.initialBudget)}</dd>
              </div>
              {calc.totalIncome > 0 && (
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-[var(--text-secondary)]">Total income (+)</dt>
                  <dd className="font-medium text-[var(--success-text)]">+{fmt(calc.totalIncome)}</dd>
                </div>
              )}
              {calc.transfersIn > 0 && (
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-[var(--text-secondary)]">Transfers in (+)</dt>
                  <dd className="font-medium text-[var(--accent-text)]">+{fmt(calc.transfersIn)}</dd>
                </div>
              )}
              {calc.transfersOut > 0 && (
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-[var(--text-secondary)]">Transfers out (-)</dt>
                  <dd className="font-medium text-[var(--text-primary)]">-{fmt(calc.transfersOut)}</dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-4">
                <dt className="text-[var(--text-secondary)]">Actual expenses paid (A)</dt>
                <dd className="font-medium text-[var(--text-primary)]">-{fmt(calc.actualExpenses)}</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-[var(--text-secondary)]">Remaining future fixed expenses (F)</dt>
                <dd className="font-medium text-[var(--text-primary)]">-{fmt(calc.remainingFixedExpenses)}</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-[var(--text-secondary)]">
                  Remaining future estimated ({activeScenario}) (E)
                </dt>
                <dd className="font-medium text-[var(--text-primary)]">
                  -{fmt(sc.remainingEstimatedExpenses)}
                </dd>
              </div>

              <div className="border-t border-[var(--border)] pt-2 flex items-center justify-between gap-4">
                <dt className="font-semibold text-[var(--text-primary)]">Remaining before reserve</dt>
                <dd
                  className={cn(
                    "font-bold",
                    sc.remainingBeforeReserve < 0
                      ? "text-[var(--danger-text)]"
                      : "text-[var(--text-primary)]"
                  )}
                >
                  {fmt(sc.remainingBeforeReserve)}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-4">
                <dt className="text-[var(--text-secondary)]">
                  Emergency reserve (
                  {calc.reserveMethod === "fixed"
                    ? `Fixed ${fmt(calc.reserveFixedAmount)}`
                    : `${calc.reservePercentage}%`}
                  )
                </dt>
                <dd className="font-medium text-[var(--text-primary)]">-{fmt(sc.reserveAmount)}</dd>
              </div>

              <div className="flex items-center justify-between gap-4">
                <dt className="font-semibold text-[var(--text-primary)]">Spendable amount</dt>
                <dd className="font-bold text-[var(--text-primary)]">{fmt(sc.spendableAmount)}</dd>
              </div>

              <div className="flex items-center justify-between gap-4">
                <dt className="text-[var(--text-secondary)]">Remaining active spending days (D)</dt>
                <dd className="font-semibold text-[var(--text-primary)]">
                  {calc.remainingSpendingDays} {calc.remainingSpendingDays === 1 ? "day" : "days"}
                </dd>
              </div>

              <div className="border-t border-[var(--border)] pt-2.5 flex items-center justify-between gap-4">
                <dt className="font-bold text-[var(--text-primary)]">
                  {activeScenario === "high"
                    ? "Safe daily budget (rounded down)"
                    : activeScenario === "medium"
                      ? "Flexible daily budget (rounded down)"
                      : "Optimistic daily budget (rounded down)"}
                </dt>
                <dd className="text-base font-bold text-[var(--accent-text)]">
                  {fmt(sc.dailyAllowance)}
                </dd>
              </div>
            </dl>
          </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

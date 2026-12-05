"use client";

import * as React from "react";
import { motion } from "framer-motion";
import type { Budget, BudgetCalculation, NumberFormatPreference } from "@/types/domain";
import { WalletCard } from "@/components/wallet/WalletCard";
import { cn } from "@/lib/utils";

interface WalletStackProps {
  budgets: Budget[];
  calculationsById: Record<string, BudgetCalculation>;
  selectedBudgetId: string;
  hideBalances?: boolean;
  onSelect: (budgetId: string) => void;
  onOpen: (budgetId: string) => void;
  fmtPref: { numberFormat: NumberFormatPreference; showDecimals: boolean };
}

export function WalletStack({
  budgets,
  calculationsById,
  selectedBudgetId,
  hideBalances = false,
  onSelect,
  onOpen,
  fmtPref,
}: WalletStackProps) {
  const indexById = React.useMemo(() => {
    const map = new Map<string, number>();
    budgets.forEach((b, i) => map.set(b.id, i));
    return map;
  }, [budgets]);

  const ordered = React.useMemo(() => {
    const back = budgets.filter((b) => b.id !== selectedBudgetId);
    const front = budgets.find((b) => b.id === selectedBudgetId);
    return front ? [...back, front] : budgets;
  }, [budgets, selectedBudgetId]);

  if (ordered.length === 0) return null;

  return (
    <div className="w-full" aria-label="Budget wallet cards">
      <div className="relative flex flex-col">
        {ordered.map((budget, stackPos) => {
          const calc = calculationsById[budget.id];
          if (!calc) return null;
          const isFront = stackPos === ordered.length - 1;
          const themeIndex = indexById.get(budget.id) ?? stackPos;

          return (
            <motion.div
              key={budget.id}
              layout
              whileTap={{ scale: 0.975 }}
              transition={{ type: "spring", stiffness: 380, damping: 30 }}
              style={{ zIndex: stackPos + 1 }}
              className={cn(
                "relative",
                stackPos > 0 && "-mt-[152px] sm:-mt-[228px]"
              )}
            >
              <button
                type="button"
                onClick={() => {
                  if (isFront) {
                    onOpen(budget.id);
                  } else {
                    onSelect(budget.id);
                  }
                }}
                aria-label={
                  isFront
                    ? `Open ${budget.name} wallet details`
                    : `Select ${budget.name} wallet card`
                }
                aria-pressed={isFront}
                className={cn(
                  "block w-full rounded-[24px] text-left transition-transform duration-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-text)]",
                  isFront
                    ? "hover:-translate-y-0.5 active:scale-[0.995]"
                    : "hover:-translate-y-2.5 active:scale-[0.99]"
                )}
              >
                <WalletCard
                  budget={budget}
                  calc={calc}
                  themeIndex={themeIndex}
                  variant="stack"
                  isFront={isFront}
                  hideBalances={hideBalances}
                  fmtPref={fmtPref}
                />
              </button>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

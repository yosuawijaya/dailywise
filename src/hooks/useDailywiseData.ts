"use client";

import { useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, DEFAULT_SETTINGS } from "@/lib/db";
import { aggregateByCurrency, calculateBudget } from "@/features/calculations/engine";
import type {
  AppSettings,
  Budget,
  BudgetCalculation,
  Expense,
  Transaction,
} from "@/types/domain";

export interface DailywiseStoreState {
  isLoading: boolean;
  budgets: Budget[];
  activeBudgets: Budget[];
  archivedBudgets: Budget[];
  expenses: Expense[];
  transactions: Transaction[];
  settings: AppSettings;
  calculationsById: Record<string, BudgetCalculation>;
  currencyTotals: ReturnType<typeof aggregateByCurrency>;
  budgetsById: Record<string, Budget>;
}

export function useDailywiseData(): DailywiseStoreState {
  const budgets = useLiveQuery(() => db.budgets.orderBy("updatedAt").reverse().toArray(), []);
  const expenses = useLiveQuery(() => db.expenses.orderBy("updatedAt").reverse().toArray(), []);
  const transactions = useLiveQuery(
    () => db.transactions.orderBy("date").reverse().toArray(),
    []
  );
  const settingsRecord = useLiveQuery(() => db.settings.get("default"), []);

  const isLoading =
    budgets === undefined || expenses === undefined || transactions === undefined;

  return useMemo(() => {
    const safeBudgets = budgets ?? [];
    const safeExpenses = expenses ?? [];
    const safeTransactions = transactions ?? [];
    const settings = settingsRecord ?? DEFAULT_SETTINGS;

    const activeBudgets = safeBudgets.filter((b) => b.status === "active");
    const archivedBudgets = safeBudgets.filter((b) => b.status === "archived");

    const budgetsById: Record<string, Budget> = {};
    const calculationsById: Record<string, BudgetCalculation> = {};

    for (const budget of safeBudgets) {
      budgetsById[budget.id] = budget;
      calculationsById[budget.id] = calculateBudget({
        budget,
        expenses: safeExpenses,
        transactions: safeTransactions,
      });
    }

    const currencyTotals = aggregateByCurrency(safeBudgets, calculationsById);

    return {
      isLoading,
      budgets: safeBudgets,
      activeBudgets,
      archivedBudgets,
      expenses: safeExpenses,
      transactions: safeTransactions,
      settings,
      calculationsById,
      currencyTotals,
      budgetsById,
    };
  }, [budgets, expenses, transactions, settingsRecord, isLoading]);
}

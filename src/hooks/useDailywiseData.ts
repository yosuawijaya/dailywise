"use client";

import { useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, DEFAULT_SETTINGS } from "@/lib/db";
import { aggregateByCurrency, calculateBudget } from "@/features/calculations/engine";
import {
  INCOME_CATEGORIES,
  TRANSACTION_CATEGORIES,
  type AppSettings,
  type Budget,
  type BudgetCalculation,
  type CategoryLimit,
  type CustomCategory,
  type Expense,
  type MonthlyBudget,
  type SavingsGoal,
  type Transaction,
  type Transfer,
} from "@/types/domain";

export interface DailywiseStoreState {
  isLoading: boolean;
  budgets: Budget[];
  activeBudgets: Budget[];
  archivedBudgets: Budget[];
  expenses: Expense[];
  transactions: Transaction[];
  transfers: Transfer[];
  customCategories: CustomCategory[];
  monthlyBudgets: MonthlyBudget[];
  categoryLimits: CategoryLimit[];
  savingsGoals: SavingsGoal[];
  expenseCategories: string[];
  incomeCategories: string[];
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
  const transfers = useLiveQuery(() => db.transfers.orderBy("date").reverse().toArray(), []);
  const customCategories = useLiveQuery(
    () => db.categories.orderBy("createdAt").toArray(),
    []
  );
  const monthlyBudgets = useLiveQuery(
    () => db.monthlyBudgets.orderBy("period").reverse().toArray(),
    []
  );
  const categoryLimits = useLiveQuery(
    () => db.categoryLimits.orderBy("period").reverse().toArray(),
    []
  );
  const savingsGoals = useLiveQuery(
    () => db.savingsGoals.orderBy("updatedAt").reverse().toArray(),
    []
  );
  const settingsRecord = useLiveQuery(() => db.settings.get("default"), []);

  const isLoading =
    budgets === undefined ||
    expenses === undefined ||
    transactions === undefined ||
    transfers === undefined ||
    customCategories === undefined ||
    monthlyBudgets === undefined ||
    categoryLimits === undefined ||
    savingsGoals === undefined;

  return useMemo(() => {
    const safeBudgets = budgets ?? [];
    const safeExpenses = expenses ?? [];
    const safeTransactions = transactions ?? [];
    const safeTransfers = transfers ?? [];
    const safeCategories = customCategories ?? [];
    const safeMonthlyBudgets = monthlyBudgets ?? [];
    const safeCategoryLimits = categoryLimits ?? [];
    const safeSavingsGoals = savingsGoals ?? [];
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
        transfers: safeTransfers,
      });
    }

    const currencyTotals = aggregateByCurrency(safeBudgets, calculationsById);

    const expenseCategorySet = new Set<string>(TRANSACTION_CATEGORIES);
    const incomeCategorySet = new Set<string>(INCOME_CATEGORIES);
    for (const cat of safeCategories) {
      if (cat.kind === "income") {
        incomeCategorySet.add(cat.name);
      } else {
        expenseCategorySet.add(cat.name);
      }
    }

    return {
      isLoading,
      budgets: safeBudgets,
      activeBudgets,
      archivedBudgets,
      expenses: safeExpenses,
      transactions: safeTransactions,
      transfers: safeTransfers,
      customCategories: safeCategories,
      monthlyBudgets: safeMonthlyBudgets,
      categoryLimits: safeCategoryLimits,
      savingsGoals: safeSavingsGoals,
      expenseCategories: Array.from(expenseCategorySet),
      incomeCategories: Array.from(incomeCategorySet),
      settings,
      calculationsById,
      currencyTotals,
      budgetsById,
    };
  }, [
    budgets,
    expenses,
    transactions,
    transfers,
    customCategories,
    monthlyBudgets,
    categoryLimits,
    savingsGoals,
    settingsRecord,
    isLoading,
  ]);
}

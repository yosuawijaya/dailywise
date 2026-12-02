import type {
  Budget,
  BudgetCalculation,
  CurrencyCode,
  Expense,
  ScenarioKey,
  ScenarioResult,
  Transaction,
} from "@/types/domain";
import { getMinorUnitFactor } from "@/lib/currency";
import { countActiveDaysInRange, countRemainingSpendingDays, getTodayISO } from "@/lib/date";

export interface CalculationInput {
  budget: Budget;
  expenses: Expense[];
  transactions: Transaction[];
  /** Optional YYYY-MM-DD override for deterministic testing. Defaults to local today. */
  asOfDate?: string;
}

/**
 * Compute remaining unpaid occurrences for an expense.
 * Paid or completed expenses always return 0 so they are never double-counted.
 */
export function getRemainingOccurrences(expense: Expense): number {
  if (expense.status === "paid" || expense.status === "completed") {
    return 0;
  }
  const total = Math.max(1, Math.floor(expense.totalOccurrences || 1));
  const completed = Math.max(0, Math.floor(expense.completedOccurrences || 0));
  return Math.max(0, total - completed);
}

/**
 * Sum remaining future fixed expenses (F) in integer minor units.
 */
export function calculateRemainingFixedExpenses(expenses: Expense[]): number {
  let total = 0;
  for (const exp of expenses) {
    if (exp.type !== "fixed") continue;
    const remainingCount = getRemainingOccurrences(exp);
    if (remainingCount <= 0) continue;
    total += Math.max(0, Math.round(exp.fixedAmount)) * remainingCount;
  }
  return total;
}

/**
 * Sum remaining future estimated expenses (E) for a given scenario in integer minor units.
 */
export function calculateRemainingEstimatedExpenses(
  expenses: Expense[],
  scenario: ScenarioKey
): number {
  let total = 0;
  for (const exp of expenses) {
    if (exp.type !== "estimated") continue;
    const remainingCount = getRemainingOccurrences(exp);
    if (remainingCount <= 0) continue;

    let unitAmount = 0;
    if (scenario === "low") {
      unitAmount = exp.minimumAmount;
    } else if (scenario === "medium") {
      unitAmount = exp.expectedAmount;
    } else {
      unitAmount = exp.maximumAmount;
    }
    total += Math.max(0, Math.round(unitAmount)) * remainingCount;
  }
  return total;
}

/**
 * Compute a single scenario result using pure integer minor-unit arithmetic.
 */
export function calculateScenario(params: {
  scenario: ScenarioKey;
  initialBudget: number;
  actualExpenses: number;
  remainingFixedExpenses: number;
  remainingEstimatedExpenses: number;
  reservePercentage: number;
  remainingSpendingDays: number;
  currency: CurrencyCode;
}): ScenarioResult {
  const {
    scenario,
    initialBudget,
    actualExpenses,
    remainingFixedExpenses,
    remainingEstimatedExpenses,
    reservePercentage,
    remainingSpendingDays,
    currency,
  } = params;

  const clampedReservePct = Math.min(100, Math.max(0, reservePercentage));
  const remainingBeforeReserve =
    initialBudget - actualExpenses - remainingFixedExpenses - remainingEstimatedExpenses;

  const isOverBudget = remainingBeforeReserve < 0;
  const deficitAmount = isOverBudget ? Math.abs(remainingBeforeReserve) : 0;

  // Reserve = max(0, Remaining) * R / 100 (rounded to nearest minor unit)
  const reserveAmount =
    remainingBeforeReserve > 0
      ? Math.round((remainingBeforeReserve * clampedReservePct) / 100)
      : 0;

  // Spendable = max(0, Remaining - Reserve)
  const spendableAmount = Math.max(0, remainingBeforeReserve - reserveAmount);

  // Daily Budget = floor(Spendable / D) rounded down to whole major currency units
  // Matches PRD examples: HKD 94.50 / 4 => HKD 23; HKD 105 / 4 => HKD 26
  let dailyAllowance = 0;
  if (remainingSpendingDays > 0 && spendableAmount > 0) {
    const unitFactor = getMinorUnitFactor(currency);
    const wholeMajorPerDay = Math.floor(spendableAmount / (remainingSpendingDays * unitFactor));
    dailyAllowance = Math.max(0, wholeMajorPerDay * unitFactor);
  }

  return {
    scenario,
    remainingEstimatedExpenses,
    remainingBeforeReserve,
    reserveAmount,
    spendableAmount,
    dailyAllowance,
    isOverBudget,
    deficitAmount,
  };
}

/**
 * Main pure calculation engine for a single budget.
 * Independent of React, UI, or IndexedDB.
 */
export function calculateBudget(input: CalculationInput): BudgetCalculation {
  const { budget, expenses, transactions, asOfDate = getTodayISO() } = input;

  // Filter strictly to this budget's records to guarantee isolation
  const budgetExpenses = expenses.filter((e) => e.budgetId === budget.id);
  const budgetTransactions = transactions.filter((t) => t.budgetId === budget.id);

  const initialBudget = Math.max(0, Math.round(budget.totalAmount));

  let totalIncome = 0;
  let actualExpenses = 0;
  let reserveUsedAmount = 0;
  for (const tx of budgetTransactions) {
    const amt = Math.max(0, Math.round(tx.amount));
    if (tx.type === "income") {
      totalIncome += amt;
    } else {
      actualExpenses += amt;
      if (tx.type === "reserve_usage") {
        reserveUsedAmount += amt;
      }
    }
  }

  const totalFunds = initialBudget + totalIncome;
  const currentBalance = totalFunds - actualExpenses;
  const remainingFixedExpenses = calculateRemainingFixedExpenses(budgetExpenses);

  const totalSpendingDays = countActiveDaysInRange(
    budget.startDate,
    budget.endDate,
    budget.activeDays
  );
  const remainingSpendingDays = countRemainingSpendingDays(
    budget.startDate,
    budget.endDate,
    budget.activeDays,
    asOfDate
  );

  const low = calculateScenario({
    scenario: "low",
    initialBudget: totalFunds,
    actualExpenses,
    remainingFixedExpenses,
    remainingEstimatedExpenses: calculateRemainingEstimatedExpenses(budgetExpenses, "low"),
    reservePercentage: budget.reservePercentage,
    remainingSpendingDays,
    currency: budget.currency,
  });

  const medium = calculateScenario({
    scenario: "medium",
    initialBudget: totalFunds,
    actualExpenses,
    remainingFixedExpenses,
    remainingEstimatedExpenses: calculateRemainingEstimatedExpenses(budgetExpenses, "medium"),
    reservePercentage: budget.reservePercentage,
    remainingSpendingDays,
    currency: budget.currency,
  });

  const high = calculateScenario({
    scenario: "high",
    initialBudget: totalFunds,
    actualExpenses,
    remainingFixedExpenses,
    remainingEstimatedExpenses: calculateRemainingEstimatedExpenses(budgetExpenses, "high"),
    reservePercentage: budget.reservePercentage,
    remainingSpendingDays,
    currency: budget.currency,
  });

  const utilizationPercentage =
    totalFunds > 0 ? Math.round((actualExpenses / totalFunds) * 100) : 0;

  return {
    budgetId: budget.id,
    currency: budget.currency,
    initialBudget,
    totalIncome,
    actualExpenses,
    reserveUsedAmount,
    currentBalance,
    remainingFixedExpenses,
    reservePercentage: budget.reservePercentage,
    remainingSpendingDays,
    totalSpendingDays,
    scenarios: { low, medium, high },
    safeDailyBudget: high.dailyAllowance,
    flexibleDailyBudget: medium.dailyAllowance,
    utilizationPercentage,
  };
}

export interface CurrencyGroupTotal {
  currency: CurrencyCode;
  budgetCount: number;
  totalInitial: number;
  totalCurrentBalance: number;
  totalActualExpenses: number;
  totalSafeDailyBudget: number;
}

/**
 * Group active budget totals by currency so different currencies are never misleadingly combined.
 */
export function aggregateByCurrency(
  budgets: Budget[],
  calculationsById: Record<string, BudgetCalculation>
): CurrencyGroupTotal[] {
  const map = new Map<CurrencyCode, CurrencyGroupTotal>();

  for (const budget of budgets) {
    if (budget.status !== "active") continue;
    const calc = calculationsById[budget.id];
    if (!calc) continue;

    const existing = map.get(budget.currency) ?? {
      currency: budget.currency,
      budgetCount: 0,
      totalInitial: 0,
      totalCurrentBalance: 0,
      totalActualExpenses: 0,
      totalSafeDailyBudget: 0,
    };

    existing.budgetCount += 1;
    existing.totalInitial += calc.initialBudget;
    existing.totalCurrentBalance += calc.currentBalance;
    existing.totalActualExpenses += calc.actualExpenses;
    existing.totalSafeDailyBudget += calc.safeDailyBudget;
    map.set(budget.currency, existing);
  }

  return Array.from(map.values());
}

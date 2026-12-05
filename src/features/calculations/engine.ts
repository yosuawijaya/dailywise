import type {
  Budget,
  BudgetCalculation,
  CategoryLimit,
  CategoryLimitCalculation,
  CurrencyCode,
  Expense,
  MonthlyBudget,
  MonthlyBudgetCalculation,
  ReserveMethod,
  SavingsGoal,
  SavingsGoalCalculation,
  ScenarioKey,
  ScenarioResult,
  Transaction,
  Transfer,
} from "@/types/domain";
import { getMinorUnitFactor } from "@/lib/currency";
import { countActiveDaysInRange, countRemainingSpendingDays, getTodayISO } from "@/lib/date";

export interface CalculationInput {
  budget: Budget;
  expenses: Expense[];
  transactions: Transaction[];
  transfers?: Transfer[];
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
  reserveMethod?: ReserveMethod;
  reservePercentage: number;
  reserveFixedAmount?: number;
  remainingSpendingDays: number;
  currency: CurrencyCode;
}): ScenarioResult {
  const {
    scenario,
    initialBudget,
    actualExpenses,
    remainingFixedExpenses,
    remainingEstimatedExpenses,
    reserveMethod = "percentage",
    reservePercentage,
    reserveFixedAmount = 0,
    remainingSpendingDays,
    currency,
  } = params;

  const clampedReservePct = Math.min(100, Math.max(0, reservePercentage));
  const safeFixedReserve = Math.max(0, Math.round(reserveFixedAmount));
  const remainingBeforeReserve =
    initialBudget - actualExpenses - remainingFixedExpenses - remainingEstimatedExpenses;

  const isOverBudget = remainingBeforeReserve < 0;
  const deficitAmount = isOverBudget ? Math.abs(remainingBeforeReserve) : 0;

  // Reserve applies only to positive remaining funds so spendable never goes negative.
  // - percentage: round(Remaining * R / 100)
  // - fixed: min(Remaining, reserveFixedAmount)
  let reserveAmount = 0;
  if (remainingBeforeReserve > 0) {
    if (reserveMethod === "fixed") {
      reserveAmount = Math.min(remainingBeforeReserve, safeFixedReserve);
    } else {
      reserveAmount = Math.round((remainingBeforeReserve * clampedReservePct) / 100);
    }
  }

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
  const { budget, expenses, transactions, transfers = [], asOfDate = getTodayISO() } = input;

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

  // Transfers affect account balance and available funds, never income or expenses
  let transfersIn = 0;
  let transfersOut = 0;
  for (const tr of transfers) {
    if (tr.currency !== budget.currency) continue;
    const amt = Math.max(0, Math.round(tr.amount));
    if (tr.toBudgetId === budget.id) {
      transfersIn += amt;
    }
    if (tr.fromBudgetId === budget.id) {
      transfersOut += amt;
    }
  }

  const totalFunds = initialBudget + totalIncome + transfersIn - transfersOut;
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

  const reserveMethod: ReserveMethod = budget.reserveMethod ?? "percentage";
  const reserveFixedAmount = Math.max(0, Math.round(budget.reserveFixedAmount ?? 0));

  const low = calculateScenario({
    scenario: "low",
    initialBudget: totalFunds,
    actualExpenses,
    remainingFixedExpenses,
    remainingEstimatedExpenses: calculateRemainingEstimatedExpenses(budgetExpenses, "low"),
    reserveMethod,
    reservePercentage: budget.reservePercentage,
    reserveFixedAmount,
    remainingSpendingDays,
    currency: budget.currency,
  });

  const medium = calculateScenario({
    scenario: "medium",
    initialBudget: totalFunds,
    actualExpenses,
    remainingFixedExpenses,
    remainingEstimatedExpenses: calculateRemainingEstimatedExpenses(budgetExpenses, "medium"),
    reserveMethod,
    reservePercentage: budget.reservePercentage,
    reserveFixedAmount,
    remainingSpendingDays,
    currency: budget.currency,
  });

  const high = calculateScenario({
    scenario: "high",
    initialBudget: totalFunds,
    actualExpenses,
    remainingFixedExpenses,
    remainingEstimatedExpenses: calculateRemainingEstimatedExpenses(budgetExpenses, "high"),
    reserveMethod,
    reservePercentage: budget.reservePercentage,
    reserveFixedAmount,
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
    transfersIn,
    transfersOut,
    actualExpenses,
    reserveUsedAmount,
    currentBalance,
    remainingFixedExpenses,
    reserveMethod,
    reservePercentage: budget.reservePercentage,
    reserveFixedAmount,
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

/**
 * Calculate actual spending, remaining amount, and utilization for a MonthlyBudget period (YYYY-MM).
 * Strictly filters by period, currency (never mixing currencies), optional wallet scope,
 * and excludes income and transfers.
 */
export function calculateMonthlyBudget(
  monthlyBudget: MonthlyBudget,
  transactions: Transaction[],
  budgetsById: Record<string, Budget>
): MonthlyBudgetCalculation {
  const allocated = Math.max(0, Math.round(monthlyBudget.allocatedAmount));
  let actualExpenses = 0;

  for (const tx of transactions) {
    if (tx.type === "income") continue;
    if (!tx.date.startsWith(monthlyBudget.period)) continue;
    if (monthlyBudget.budgetId && tx.budgetId !== monthlyBudget.budgetId) continue;

    const txBudget = budgetsById[tx.budgetId];
    if (!txBudget || txBudget.currency !== monthlyBudget.currency) continue;

    actualExpenses += Math.max(0, Math.round(tx.amount));
  }

  const remainingAmount = allocated - actualExpenses;
  const isOverBudget = actualExpenses > allocated;
  const exceededAmount = isOverBudget ? actualExpenses - allocated : 0;
  const utilizationPercentage =
    allocated > 0 ? Math.round((actualExpenses / allocated) * 100) : 0;

  return {
    monthlyBudget,
    actualExpenses,
    remainingAmount,
    utilizationPercentage,
    isOverBudget,
    exceededAmount,
  };
}

/**
 * Calculate actual spending, remaining budget, utilization, and status for a CategoryLimit in a YYYY-MM period.
 * Excludes income and transfers; isolates by currency and case-insensitive category match.
 */
export function calculateCategoryLimit(
  limit: CategoryLimit,
  transactions: Transaction[],
  budgetsById: Record<string, Budget>
): CategoryLimitCalculation {
  const limitAmount = Math.max(0, Math.round(limit.limitAmount));
  const targetCategory = limit.category.toLowerCase();
  let actualSpent = 0;

  for (const tx of transactions) {
    if (tx.type === "income") continue;
    if (!tx.date.startsWith(limit.period)) continue;
    if (tx.category.toLowerCase() !== targetCategory) continue;

    const txBudget = budgetsById[tx.budgetId];
    if (!txBudget || txBudget.currency !== limit.currency) continue;

    actualSpent += Math.max(0, Math.round(tx.amount));
  }

  const remainingAmount = limitAmount - actualSpent;
  const utilizationPercentage =
    limitAmount > 0 ? Math.round((actualSpent / limitAmount) * 100) : 0;

  const threshold = Math.min(100, Math.max(1, limit.warningThreshold || 80));
  const status: CategoryLimitCalculation["status"] =
    actualSpent >= limitAmount && limitAmount > 0
      ? "exceeded"
      : utilizationPercentage >= threshold
        ? "warning"
        : "safe";

  return {
    limit,
    actualSpent,
    remainingAmount,
    utilizationPercentage,
    status,
  };
}

/**
 * Pure calculation for a SavingsGoal (integer minor units).
 */
export function calculateSavingsGoal(
  goal: SavingsGoal,
  asOfDate: string = getTodayISO()
): SavingsGoalCalculation {
  const target = Math.max(0, Math.round(goal.targetAmount));
  const saved = Math.max(0, Math.round(goal.savedAmount));
  const remainingAmount = Math.max(0, target - saved);
  const progressPercentage =
    target > 0 ? Math.min(100, Math.round((saved / target) * 100)) : 0;
  const isCompleted = target > 0 && saved >= target;

  let daysRemaining: number | null = null;
  if (goal.targetDate && /^\d{4}-\d{2}-\d{2}$/.test(goal.targetDate)) {
    const startMs = Date.parse(`${asOfDate}T00:00:00Z`);
    const endMs = Date.parse(`${goal.targetDate}T00:00:00Z`);
    if (Number.isFinite(startMs) && Number.isFinite(endMs)) {
      daysRemaining = Math.max(0, Math.ceil((endMs - startMs) / 86400000));
    }
  }

  return {
    goal,
    remainingAmount,
    progressPercentage,
    isCompleted,
    daysRemaining,
  };
}

export interface FinancialObservations {
  savingsRatePct: number | null;
  topCategory: { name: string; amount: number; sharePct: number } | null;
  avgSpendPerActiveDay: number;
  busiestWeekday: string | null;
  expenseCount: number;
}

const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

/**
 * Derive honest, deterministic observations from actual transactions (transfers excluded).
 */
export function deriveFinancialObservations(transactions: Transaction[]): FinancialObservations {
  let income = 0;
  let expenses = 0;
  let expenseCount = 0;
  const catTotals = new Map<string, number>();
  const dayTotals = new Map<string, number>();
  const weekdayTotals = new Map<number, number>();

  for (const tx of transactions) {
    const amt = Math.max(0, Math.round(tx.amount));
    if (tx.type === "income") {
      income += amt;
    } else {
      expenses += amt;
      expenseCount += 1;
      catTotals.set(tx.category, (catTotals.get(tx.category) ?? 0) + amt);
      dayTotals.set(tx.date, (dayTotals.get(tx.date) ?? 0) + amt);
      const parsed = Date.parse(`${tx.date}T00:00:00Z`);
      if (Number.isFinite(parsed)) {
        const dow = new Date(parsed).getUTCDay();
        weekdayTotals.set(dow, (weekdayTotals.get(dow) ?? 0) + amt);
      }
    }
  }

  const savingsRatePct =
    income > 0 ? Math.round(((income - expenses) / income) * 100) : null;

  let topCategory: FinancialObservations["topCategory"] = null;
  for (const [name, amount] of catTotals.entries()) {
    if (!topCategory || amount > topCategory.amount) {
      topCategory = {
        name,
        amount,
        sharePct: expenses > 0 ? Math.round((amount / expenses) * 100) : 0,
      };
    }
  }

  const avgSpendPerActiveDay =
    dayTotals.size > 0 ? Math.round(expenses / dayTotals.size) : 0;

  let busiestWeekday: string | null = null;
  let maxDowTotal = 0;
  for (const [dow, total] of weekdayTotals.entries()) {
    if (total > maxDowTotal) {
      maxDowTotal = total;
      busiestWeekday = WEEKDAY_NAMES[dow] ?? null;
    }
  }

  return {
    savingsRatePct,
    topCategory,
    avgSpendPerActiveDay,
    busiestWeekday,
    expenseCount,
  };
}

const KEYWORD_CATEGORY_RULES: Array<{ pattern: RegExp; category: string; kind: "expense" | "income" }> = [
  { pattern: /\b(coffee|cafe|starbucks|lunch|dinner|breakfast|burger|pizza|sushi|ramen|boba|tea|restaurant|food|eat|grocer|supermarket|mart)\b/i, category: "Food", kind: "expense" },
  { pattern: /\b(uber|grab|taxi|bus|train|metro|subway|mrt|mtr|flight|fuel|gas|petrol|parking|toll|commute|transit)\b/i, category: "Transportation", kind: "expense" },
  { pattern: /\b(rent|electric|water|internet|wifi|phone|mobile|netflix|spotify|icloud|youtube|bill|utility|insurance|subscription)\b/i, category: "Bills", kind: "expense" },
  { pattern: /\b(amazon|uniqlo|zara|nike|shoes|clothes|shirt|mall|shop|store|gadget|apple)\b/i, category: "Shopping", kind: "expense" },
  { pattern: /\b(doctor|clinic|pharmacy|medicine|dental|hospital|gym|fitness|health)\b/i, category: "Health", kind: "expense" },
  { pattern: /\b(movie|cinema|concert|game|steam|bar|club|bowling|ticket|fun)\b/i, category: "Entertainment", kind: "expense" },
  { pattern: /\b(tuition|course|book|udemy|school|university|exam|study)\b/i, category: "Education", kind: "expense" },
  { pattern: /\b(salary|payroll|paycheck|wage|monthly pay)\b/i, category: "Salary", kind: "income" },
  { pattern: /\b(freelance|client|invoice|project|contract|consulting)\b/i, category: "Freelance", kind: "income" },
  { pattern: /\b(bonus|dividend|interest|cashback|refund|gift)\b/i, category: "Gift", kind: "income" },
];

/**
 * Deterministic category suggestion using past user history first, then local keyword rules.
 */
export function suggestCategoryFromDescription(
  description: string,
  type: "expense" | "income" | "reserve_usage",
  availableCategories: readonly string[],
  history: Transaction[] = []
): string | null {
  const cleaned = description.trim().toLowerCase();
  if (cleaned.length < 2) return null;

  const isIncome = type === "income";
  const lowerAvail = new Map(availableCategories.map((c) => [c.toLowerCase(), c]));

  // 1. Check past user transactions with matching description
  for (const tx of history) {
    if ((tx.type === "income") !== isIncome) continue;
    const prevDesc = tx.description.trim().toLowerCase();
    if (prevDesc.length >= 3 && (prevDesc === cleaned || cleaned.includes(prevDesc) || prevDesc.includes(cleaned))) {
      const matched = lowerAvail.get(tx.category.toLowerCase());
      if (matched) return matched;
    }
  }

  // 2. Fallback to deterministic keyword rules
  const targetKind = isIncome ? "income" : "expense";
  for (const rule of KEYWORD_CATEGORY_RULES) {
    if (rule.kind !== targetKind) continue;
    if (rule.pattern.test(cleaned)) {
      const matched = lowerAvail.get(rule.category.toLowerCase());
      if (matched) return matched;
    }
  }

  return null;
}

export interface SpendingForecast {
  avgDailyBurn: number;
  projectedRemainingSpend: number;
  projectedEndBalance: number;
  status: "on_track" | "watch" | "shortfall";
}

/**
 * Project end-of-period balance from actual daily spend rate across active spending days.
 */
export function calculateSpendingForecast(
  calc: BudgetCalculation,
  transactions: Transaction[]
): SpendingForecast {
  const expenseDates = new Set<string>();
  let totalSpent = 0;
  for (const tx of transactions) {
    if (tx.budgetId !== calc.budgetId || tx.type === "income") continue;
    expenseDates.add(tx.date);
    totalSpent += Math.max(0, Math.round(tx.amount));
  }

  const avgDailyBurn =
    expenseDates.size > 0 ? Math.round(totalSpent / expenseDates.size) : 0;
  const projectedRemainingSpend = avgDailyBurn * Math.max(0, calc.remainingSpendingDays);
  const projectedEndBalance = calc.currentBalance - projectedRemainingSpend;

  const status: SpendingForecast["status"] =
    projectedEndBalance < 0
      ? "shortfall"
      : projectedEndBalance < calc.scenarios.high.reserveAmount
        ? "watch"
        : "on_track";

  return {
    avgDailyBurn,
    projectedRemainingSpend,
    projectedEndBalance,
    status,
  };
}

export interface MonthlyRecap {
  period: string;
  currency: CurrencyCode;
  budgetName: string;
  totalIncome: number;
  totalExpenses: number;
  netSaved: number;
  savingsRatePct: number | null;
  topCategory: { name: string; amount: number; sharePct: number } | null;
  biggestExpense: { description: string; category: string; amount: number; date: string } | null;
  activeDaysCount: number;
  transactionCount: number;
  completedGoalsCount: number;
}

/**
 * Build a Monthly Recap ("Financial Wrapped") strictly from actual user data for a YYYY-MM period.
 */
export function calculateMonthlyRecap(
  period: string,
  budget: Budget,
  transactions: Transaction[],
  savingsGoals: SavingsGoal[] = []
): MonthlyRecap {
  const monthTxs = transactions.filter(
    (t) => t.budgetId === budget.id && t.date.startsWith(period)
  );

  let totalIncome = 0;
  let totalExpenses = 0;
  const catTotals = new Map<string, number>();
  const activeDates = new Set<string>();
  let biggestExpense: MonthlyRecap["biggestExpense"] = null;

  for (const tx of monthTxs) {
    const amt = Math.max(0, Math.round(tx.amount));
    activeDates.add(tx.date);
    if (tx.type === "income") {
      totalIncome += amt;
    } else {
      totalExpenses += amt;
      catTotals.set(tx.category, (catTotals.get(tx.category) ?? 0) + amt);
      if (!biggestExpense || amt > biggestExpense.amount) {
        biggestExpense = {
          description: tx.description,
          category: tx.category,
          amount: amt,
          date: tx.date,
        };
      }
    }
  }

  let topCategory: MonthlyRecap["topCategory"] = null;
  for (const [name, amount] of catTotals.entries()) {
    if (!topCategory || amount > topCategory.amount) {
      topCategory = {
        name,
        amount,
        sharePct: totalExpenses > 0 ? Math.round((amount / totalExpenses) * 100) : 0,
      };
    }
  }

  const netSaved = totalIncome - totalExpenses;
  const savingsRatePct =
    totalIncome > 0 ? Math.round((netSaved / totalIncome) * 100) : null;

  const completedGoalsCount = savingsGoals.filter(
    (g) => g.currency === budget.currency && g.targetAmount > 0 && g.savedAmount >= g.targetAmount
  ).length;

  return {
    period,
    currency: budget.currency,
    budgetName: budget.name,
    totalIncome,
    totalExpenses,
    netSaved,
    savingsRatePct,
    topCategory,
    biggestExpense,
    activeDaysCount: activeDates.size,
    transactionCount: monthTxs.length,
    completedGoalsCount,
  };
}

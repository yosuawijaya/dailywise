import { describe, expect, it } from "vitest";
import {
  aggregateByCurrency,
  calculateBudget,
  calculateCategoryLimit,
  calculateMonthlyBudget,
  calculateMonthlyRecap,
  calculateSavingsGoal,
  calculateSpendingForecast,
  deriveFinancialObservations,
  suggestCategoryFromDescription,
} from "./engine";
import type {
  Budget,
  CategoryLimit,
  Expense,
  MonthlyBudget,
  SavingsGoal,
  Transaction,
} from "@/types/domain";
import { toMinorUnits } from "@/lib/currency";

function makeBudget(overrides: Partial<Budget> = {}): Budget {
  return {
    id: "b-1",
    name: "School Budget",
    currency: "HKD",
    totalAmount: toMinorUnits(225, "HKD"),
    // Dec 2, 2026 is Wednesday -> Wed(3), Thu(4), Fri(5), Sat(6) = 4 active days
    startDate: "2026-12-02",
    endDate: "2026-12-05",
    activeDays: [3, 4, 5, 6],
    reservePercentage: 10,
    status: "active",
    createdAt: "2026-12-02T00:00:00.000Z",
    updatedAt: "2026-12-02T00:00:00.000Z",
    ...overrides,
  };
}

function makeEstimatedExpense(overrides: Partial<Expense> = {}): Expense {
  return {
    id: "e-1",
    budgetId: "b-1",
    name: "Transportation",
    type: "estimated",
    category: "Transportation",
    fixedAmount: 0,
    minimumAmount: toMinorUnits(20, "HKD"),
    expectedAmount: toMinorUnits(30, "HKD"),
    maximumAmount: toMinorUnits(40, "HKD"),
    frequency: "multiple",
    schedule: "3 trips",
    totalOccurrences: 3,
    completedOccurrences: 0,
    actualAmount: 0,
    nextDueDate: "2026-12-02",
    status: "pending",
    createdAt: "2026-12-02T00:00:00.000Z",
    updatedAt: "2026-12-02T00:00:00.000Z",
    ...overrides,
  };
}

describe("Dailywise Calculation Engine", () => {
  it("matches PRD 6.5 scenario example without reserve (R = 0%)", () => {
    const budget = makeBudget({ reservePercentage: 0 });
    const expenses = [makeEstimatedExpense()];
    const result = calculateBudget({
      budget,
      expenses,
      transactions: [],
      asOfDate: "2026-12-02",
    });

    expect(result.remainingSpendingDays).toBe(4);
    expect(result.scenarios.low.remainingEstimatedExpenses).toBe(6000);
    expect(result.scenarios.low.remainingBeforeReserve).toBe(16500);
    expect(result.scenarios.low.dailyAllowance).toBe(4100);

    expect(result.scenarios.medium.remainingEstimatedExpenses).toBe(9000);
    expect(result.scenarios.medium.remainingBeforeReserve).toBe(13500);
    expect(result.scenarios.medium.dailyAllowance).toBe(3300);

    expect(result.scenarios.high.remainingEstimatedExpenses).toBe(12000);
    expect(result.scenarios.high.remainingBeforeReserve).toBe(10500);
    expect(result.scenarios.high.dailyAllowance).toBe(2600);

    expect(result.safeDailyBudget).toBe(2600);
    expect(result.flexibleDailyBudget).toBe(3300);
  });

  it("matches PRD 6.8 & 7.8 emergency reserve example (R = 10%)", () => {
    const budget = makeBudget({ reservePercentage: 10 });
    const expenses = [makeEstimatedExpense()];
    const result = calculateBudget({
      budget,
      expenses,
      transactions: [],
      asOfDate: "2026-12-02",
    });

    expect(result.scenarios.high.remainingBeforeReserve).toBe(10500);
    expect(result.scenarios.high.reserveAmount).toBe(1050); // HKD 10.50
    expect(result.scenarios.high.spendableAmount).toBe(9450); // HKD 94.50
    expect(result.safeDailyBudget).toBe(2300); // HKD 23
  });

  it("recalculates without double-counting when an estimated occurrence is recorded (PRD 6.7)", () => {
    const budget = makeBudget({ reservePercentage: 10 });
    const expenses = [
      makeEstimatedExpense({
        completedOccurrences: 1,
        actualAmount: toMinorUnits(25, "HKD"),
        status: "partial",
      }),
    ];
    const transactions: Transaction[] = [
      {
        id: "t-1",
        budgetId: "b-1",
        expenseId: "e-1",
        amount: toMinorUnits(25, "HKD"),
        category: "Transportation",
        type: "expense",
        description: "Trip 1",
        date: "2026-12-02",
        createdAt: "2026-12-02T09:00:00.000Z",
        updatedAt: "2026-12-02T09:00:00.000Z",
      },
    ];

    const result = calculateBudget({
      budget,
      expenses,
      transactions,
      asOfDate: "2026-12-02",
    });

    // Actual = 25, remaining high est = 2 * 40 = 80 => Remaining = 225 - 25 - 80 = 120
    expect(result.actualExpenses).toBe(2500);
    expect(result.scenarios.high.remainingEstimatedExpenses).toBe(8000);
    expect(result.scenarios.high.remainingBeforeReserve).toBe(12000);
    expect(result.scenarios.high.reserveAmount).toBe(1200);
    expect(result.scenarios.high.spendableAmount).toBe(10800);
    expect(result.safeDailyBudget).toBe(2700); // floor(108 / 4) = 27
  });

  it("excludes paid fixed expenses and never produces a positive safe budget when over-budget", () => {
    const budget = makeBudget({ totalAmount: toMinorUnits(100, "HKD"), reservePercentage: 10 });
    const expenses: Expense[] = [
      {
        id: "f-1",
        budgetId: "b-1",
        name: "Paid Subscription",
        type: "fixed",
        category: "Bills",
        fixedAmount: toMinorUnits(50, "HKD"),
        minimumAmount: 0,
        expectedAmount: 0,
        maximumAmount: 0,
        frequency: "once",
        schedule: "Monthly",
        totalOccurrences: 1,
        completedOccurrences: 1,
        actualAmount: toMinorUnits(50, "HKD"),
        nextDueDate: "2026-12-02",
        status: "paid",
        createdAt: "2026-12-02T00:00:00.000Z",
        updatedAt: "2026-12-02T00:00:00.000Z",
      },
      {
        id: "f-2",
        budgetId: "b-1",
        name: "School Fee",
        type: "fixed",
        category: "Education",
        fixedAmount: toMinorUnits(120, "HKD"),
        minimumAmount: 0,
        expectedAmount: 0,
        maximumAmount: 0,
        frequency: "once",
        schedule: "Due Friday",
        totalOccurrences: 1,
        completedOccurrences: 0,
        actualAmount: 0,
        nextDueDate: "2026-12-04",
        status: "pending",
        createdAt: "2026-12-02T00:00:00.000Z",
        updatedAt: "2026-12-02T00:00:00.000Z",
      },
    ];

    const result = calculateBudget({
      budget,
      expenses,
      transactions: [],
      asOfDate: "2026-12-02",
    });

    expect(result.remainingFixedExpenses).toBe(12000);
    expect(result.scenarios.high.remainingBeforeReserve).toBe(-2000);
    expect(result.scenarios.high.isOverBudget).toBe(true);
    expect(result.scenarios.high.deficitAmount).toBe(2000);
    expect(result.scenarios.high.reserveAmount).toBe(0);
    expect(result.scenarios.high.spendableAmount).toBe(0);
    expect(result.safeDailyBudget).toBe(0);
  });

  it("returns 0 daily allowance when remaining spending days D = 0", () => {
    const budget = makeBudget();
    const result = calculateBudget({
      budget,
      expenses: [],
      transactions: [],
      asOfDate: "2026-12-10", // Past endDate
    });

    expect(result.remainingSpendingDays).toBe(0);
    expect(result.safeDailyBudget).toBe(0);
    expect(result.flexibleDailyBudget).toBe(0);
  });

  it("keeps different currencies separate and excludes archived budgets in aggregates", () => {
    const b1 = makeBudget({ id: "b-hkd", currency: "HKD", totalAmount: 20000 });
    const b2 = makeBudget({ id: "b-usd", currency: "USD", totalAmount: 10000 });
    const b3 = makeBudget({
      id: "b-archived",
      currency: "HKD",
      totalAmount: 50000,
      status: "archived",
    });

    const calcs = {
      "b-hkd": calculateBudget({ budget: b1, expenses: [], transactions: [], asOfDate: "2026-12-02" }),
      "b-usd": calculateBudget({ budget: b2, expenses: [], transactions: [], asOfDate: "2026-12-02" }),
      "b-archived": calculateBudget({ budget: b3, expenses: [], transactions: [], asOfDate: "2026-12-02" }),
    };

    const grouped = aggregateByCurrency([b1, b2, b3], calcs);
    expect(grouped).toHaveLength(2);
    const hkd = grouped.find((g) => g.currency === "HKD");
    const usd = grouped.find((g) => g.currency === "USD");
    expect(hkd?.budgetCount).toBe(1);
    expect(hkd?.totalCurrentBalance).toBe(20000);
    expect(usd?.budgetCount).toBe(1);
    expect(usd?.totalCurrentBalance).toBe(10000);
  });

  it("adds income to available balance and preserves lifetime multi-year transactions", () => {
    const budget = makeBudget({
      totalAmount: 20000, // HK$200
      reservePercentage: 0,
    });

    const txs: Transaction[] = [
      {
        id: "tx-inc-2025",
        budgetId: budget.id,
        expenseId: null,
        amount: 10000, // +HK$100
        category: "Salary",
        type: "income",
        description: "Bonus",
        date: "2025-11-15",
        createdAt: "2025-11-15T00:00:00.000Z",
        updatedAt: "2025-11-15T00:00:00.000Z",
      },
      {
        id: "tx-exp-2025",
        budgetId: budget.id,
        expenseId: null,
        amount: 4000, // -HK$40
        category: "Food",
        type: "expense",
        description: "Dinner",
        date: "2025-12-20",
        createdAt: "2025-12-20T00:00:00.000Z",
        updatedAt: "2025-12-20T00:00:00.000Z",
      },
      {
        id: "tx-exp-2026",
        budgetId: budget.id,
        expenseId: null,
        amount: 6000, // -HK$60
        category: "Transportation",
        type: "expense",
        description: "Transit",
        date: "2026-12-02",
        createdAt: "2026-12-02T00:00:00.000Z",
        updatedAt: "2026-12-02T00:00:00.000Z",
      },
    ];

    // Total funds = 200 + 100 = 300; expenses = 40 + 60 = 100; balance = 200; 4 days => HK$50/day
    const result = calculateBudget({
      budget,
      expenses: [],
      transactions: txs,
      asOfDate: "2026-12-02",
    });

    expect(result.totalIncome).toBe(10000);
    expect(result.actualExpenses).toBe(10000);
    expect(result.currentBalance).toBe(20000);
    expect(result.safeDailyBudget).toBe(5000);
  });

  it("moves balance via same-currency transfers without counting as income or expense", () => {
    const source = makeBudget({
      id: "b-src",
      name: "Bank",
      currency: "HKD",
      totalAmount: 50000, // HK$500
      reservePercentage: 0,
    });
    const dest = makeBudget({
      id: "b-dst",
      name: "Savings",
      currency: "HKD",
      totalAmount: 10000, // HK$100
      reservePercentage: 0,
    });

    const transfers = [
      {
        id: "tr-1",
        fromBudgetId: source.id,
        toBudgetId: dest.id,
        amount: 15000, // HK$150
        currency: "HKD" as const,
        date: "2026-12-02",
        notes: "Monthly savings",
        createdAt: "2026-12-02T00:00:00.000Z",
        updatedAt: "2026-12-02T00:00:00.000Z",
      },
      // Mismatched currency transfer must be ignored by engine guard
      {
        id: "tr-bad-currency",
        fromBudgetId: source.id,
        toBudgetId: dest.id,
        amount: 99900,
        currency: "USD" as const,
        date: "2026-12-02",
        createdAt: "2026-12-02T00:00:00.000Z",
        updatedAt: "2026-12-02T00:00:00.000Z",
      },
    ];

    const srcCalc = calculateBudget({
      budget: source,
      expenses: [],
      transactions: [],
      transfers,
      asOfDate: "2026-12-02",
    });
    const dstCalc = calculateBudget({
      budget: dest,
      expenses: [],
      transactions: [],
      transfers,
      asOfDate: "2026-12-02",
    });

    // Source: 500 - 150 = 350; 350 / 4 = 87.5 -> floor 87
    expect(srcCalc.transfersOut).toBe(15000);
    expect(srcCalc.transfersIn).toBe(0);
    expect(srcCalc.totalIncome).toBe(0);
    expect(srcCalc.actualExpenses).toBe(0);
    expect(srcCalc.currentBalance).toBe(35000);
    expect(srcCalc.safeDailyBudget).toBe(8700);

    // Destination: 100 + 150 = 250; 250 / 4 = 62.5 -> floor 62
    expect(dstCalc.transfersIn).toBe(15000);
    expect(dstCalc.transfersOut).toBe(0);
    expect(dstCalc.totalIncome).toBe(0);
    expect(dstCalc.actualExpenses).toBe(0);
    expect(dstCalc.currentBalance).toBe(25000);
    expect(dstCalc.safeDailyBudget).toBe(6200);

    // Combined net worth is unchanged (500 + 100 = 600), no double-counting
    const grouped = aggregateByCurrency([source, dest], {
      [source.id]: srcCalc,
      [dest.id]: dstCalc,
    });
    expect(grouped).toHaveLength(1);
    expect(grouped[0].totalCurrentBalance).toBe(60000);
    expect(grouped[0].totalActualExpenses).toBe(0);
  });

  it("supports fixed-amount reserve and caps reserve safely when balance is insufficient", () => {
    const budget = makeBudget({
      totalAmount: 50000, // HK$500
      reserveMethod: "fixed",
      reservePercentage: 10,
      reserveFixedAmount: 10000, // HK$100 fixed reserve
    });

    // 500 - 100 = 400 spendable / 4 days = HK$100/day
    const normal = calculateBudget({
      budget,
      expenses: [],
      transactions: [],
      asOfDate: "2026-12-02",
    });
    expect(normal.reserveMethod).toBe("fixed");
    expect(normal.scenarios.high.reserveAmount).toBe(10000);
    expect(normal.scenarios.high.spendableAmount).toBe(40000);
    expect(normal.safeDailyBudget).toBe(10000);

    // Fixed reserve HK$800 > HK$500 balance -> capped at HK$500, spendable = 0, daily = 0
    const capped = calculateBudget({
      budget: { ...budget, reserveFixedAmount: 80000 },
      expenses: [],
      transactions: [],
      asOfDate: "2026-12-02",
    });
    expect(capped.scenarios.high.reserveAmount).toBe(50000);
    expect(capped.scenarios.high.spendableAmount).toBe(0);
    expect(capped.safeDailyBudget).toBe(0);
  });

  it("calculates current and historical monthly budgets isolated by period and currency", () => {
    const usdWallet = makeBudget({ id: "w-usd", currency: "USD", totalAmount: 200000 });
    const hkdWallet = makeBudget({ id: "w-hkd", currency: "HKD", totalAmount: 200000 });
    const budgetsById = { [usdWallet.id]: usdWallet, [hkdWallet.id]: hkdWallet };

    const txs: Transaction[] = [
      {
        id: "t1",
        budgetId: usdWallet.id,
        expenseId: null,
        amount: 30000, // -$300 in Dec
        category: "Food",
        type: "expense",
        description: "Groceries",
        date: "2026-12-05",
        createdAt: "2026-12-05T00:00:00.000Z",
        updatedAt: "2026-12-05T00:00:00.000Z",
      },
      {
        id: "t2",
        budgetId: usdWallet.id,
        expenseId: null,
        amount: 50000, // +$500 income in Dec (excluded)
        category: "Salary",
        type: "income",
        description: "Paycheck",
        date: "2026-12-01",
        createdAt: "2026-12-01T00:00:00.000Z",
        updatedAt: "2026-12-01T00:00:00.000Z",
      },
      {
        id: "t3",
        budgetId: hkdWallet.id,
        expenseId: null,
        amount: 20000, // HKD expense in Dec (excluded from USD monthly budget)
        category: "Food",
        type: "expense",
        description: "HK lunch",
        date: "2026-12-05",
        createdAt: "2026-12-05T00:00:00.000Z",
        updatedAt: "2026-12-05T00:00:00.000Z",
      },
      {
        id: "t4",
        budgetId: usdWallet.id,
        expenseId: null,
        amount: 95000, // -$950 in Nov (historical over-budget month)
        category: "Shopping",
        type: "expense",
        description: "Winter coat",
        date: "2026-11-18",
        createdAt: "2026-11-18T00:00:00.000Z",
        updatedAt: "2026-11-18T00:00:00.000Z",
      },
    ];

    const decBudget: MonthlyBudget = {
      id: "mb-dec",
      period: "2026-12",
      currency: "USD",
      allocatedAmount: 100000, // $1,000
      createdAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-01T00:00:00.000Z",
    };
    const novBudget: MonthlyBudget = {
      id: "mb-nov",
      period: "2026-11",
      currency: "USD",
      allocatedAmount: 80000, // $800
      createdAt: "2026-11-01T00:00:00.000Z",
      updatedAt: "2026-11-01T00:00:00.000Z",
    };

    const decCalc = calculateMonthlyBudget(decBudget, txs, budgetsById);
    expect(decCalc.actualExpenses).toBe(30000);
    expect(decCalc.remainingAmount).toBe(70000);
    expect(decCalc.utilizationPercentage).toBe(30);
    expect(decCalc.isOverBudget).toBe(false);
    expect(decCalc.exceededAmount).toBe(0);

    const novCalc = calculateMonthlyBudget(novBudget, txs, budgetsById);
    expect(novCalc.actualExpenses).toBe(95000);
    expect(novCalc.remainingAmount).toBe(-15000);
    expect(novCalc.utilizationPercentage).toBe(119);
    expect(novCalc.isOverBudget).toBe(true);
    expect(novCalc.exceededAmount).toBe(15000);
  });

  it("evaluates category spending limit safe, warning, and exceeded statuses", () => {
    const usdWallet = makeBudget({ id: "w-usd", currency: "USD" });
    const budgetsById = { [usdWallet.id]: usdWallet };

    const foodLimit: CategoryLimit = {
      id: "cl-food",
      period: "2026-12",
      currency: "USD",
      category: "Food",
      limitAmount: 20000, // $200
      warningThreshold: 80,
      createdAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-01T00:00:00.000Z",
    };

    const makeFoodTx = (amount: number): Transaction => ({
      id: `tx-${amount}`,
      budgetId: usdWallet.id,
      expenseId: null,
      amount,
      category: "Food",
      type: "expense",
      description: "Meal",
      date: "2026-12-03",
      createdAt: "2026-12-03T00:00:00.000Z",
      updatedAt: "2026-12-03T00:00:00.000Z",
    });

    const safe = calculateCategoryLimit(foodLimit, [makeFoodTx(10000)], budgetsById);
    expect(safe.status).toBe("safe");
    expect(safe.utilizationPercentage).toBe(50);
    expect(safe.remainingAmount).toBe(10000);

    const warning = calculateCategoryLimit(foodLimit, [makeFoodTx(17000)], budgetsById);
    expect(warning.status).toBe("warning");
    expect(warning.utilizationPercentage).toBe(85);
    expect(warning.remainingAmount).toBe(3000);

    const exceeded = calculateCategoryLimit(foodLimit, [makeFoodTx(22000)], budgetsById);
    expect(exceeded.status).toBe("exceeded");
    expect(exceeded.utilizationPercentage).toBe(110);
    expect(exceeded.remainingAmount).toBe(-2000);
  });

  it("calculates savings goal progress, remaining amount, completion, and days left", () => {
    const goal: SavingsGoal = {
      id: "g1",
      name: "Emergency Fund",
      currency: "USD",
      targetAmount: 500000, // $5,000
      savedAmount: 150000, // $1,500
      targetDate: "2026-12-31",
      status: "active",
      createdAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-01T00:00:00.000Z",
    };

    const progress = calculateSavingsGoal(goal, "2026-12-01");
    expect(progress.progressPercentage).toBe(30);
    expect(progress.remainingAmount).toBe(350000);
    expect(progress.isCompleted).toBe(false);
    expect(progress.daysRemaining).toBe(30);

    const completed = calculateSavingsGoal({ ...goal, savedAmount: 550000 }, "2026-12-01");
    expect(completed.progressPercentage).toBe(100);
    expect(completed.remainingAmount).toBe(0);
    expect(completed.isCompleted).toBe(true);
  });

  it("derives honest financial observations from real transactions", () => {
    const txs: Transaction[] = [
      {
        id: "t1",
        budgetId: "b1",
        expenseId: null,
        amount: 200000, // $2,000 income
        category: "Salary",
        type: "income",
        description: "Paycheck",
        date: "2026-12-01",
        createdAt: "2026-12-01T00:00:00Z",
        updatedAt: "2026-12-01T00:00:00Z",
      },
      {
        id: "t2",
        budgetId: "b1",
        expenseId: null,
        amount: 60000, // $600 Bills (Tue)
        category: "Bills",
        type: "expense",
        description: "Internet",
        date: "2026-12-01",
        createdAt: "2026-12-01T00:00:00Z",
        updatedAt: "2026-12-01T00:00:00Z",
      },
      {
        id: "t3",
        budgetId: "b1",
        expenseId: null,
        amount: 40000, // $400 Food (Wed)
        category: "Food",
        type: "expense",
        description: "Groceries",
        date: "2026-12-02",
        createdAt: "2026-12-02T00:00:00Z",
        updatedAt: "2026-12-02T00:00:00Z",
      },
    ];

    const obs = deriveFinancialObservations(txs);
    // Income = 2000, Expenses = 1000 => 50% savings rate
    expect(obs.savingsRatePct).toBe(50);
    expect(obs.topCategory).toEqual({ name: "Bills", amount: 60000, sharePct: 60 });
    expect(obs.avgSpendPerActiveDay).toBe(50000);
    expect(obs.busiestWeekday).toBe("Tuesday");
    expect(obs.expenseCount).toBe(2);
  });

  it("suggests categories deterministically from history and keywords", () => {
    const avail = ["Food", "Transportation", "Bills", "Shopping", "Other"];
    expect(suggestCategoryFromDescription("Starbucks coffee", "expense", avail)).toBe("Food");
    expect(suggestCategoryFromDescription("Uber ride home", "expense", avail)).toBe("Transportation");
    expect(suggestCategoryFromDescription("Netflix monthly", "expense", avail)).toBe("Bills");
    expect(suggestCategoryFromDescription("a", "expense", avail)).toBeNull();
  });

  it("projects end-of-period spending forecast and monthly recap accurately", () => {
    const budget = makeBudget({
      id: "b-recap",
      name: "Personal Wallet",
      currency: "USD",
      totalAmount: 100000, // $1,000
      reservePercentage: 10,
    });
    const txs: Transaction[] = [
      {
        id: "r1",
        budgetId: "b-recap",
        expenseId: null,
        amount: 50000, // +$500
        category: "Salary",
        type: "income",
        description: "Freelance",
        date: "2026-12-01",
        createdAt: "2026-12-01T00:00:00Z",
        updatedAt: "2026-12-01T00:00:00Z",
      },
      {
        id: "r2",
        budgetId: "b-recap",
        expenseId: null,
        amount: 20000, // -$200
        category: "Food",
        type: "expense",
        description: "Team Dinner",
        date: "2026-12-01",
        createdAt: "2026-12-01T00:00:00Z",
        updatedAt: "2026-12-01T00:00:00Z",
      },
      {
        id: "r3",
        budgetId: "b-recap",
        expenseId: null,
        amount: 10000, // -$100
        category: "Transportation",
        type: "expense",
        description: "Metro Pass",
        date: "2026-12-02",
        createdAt: "2026-12-02T00:00:00Z",
        updatedAt: "2026-12-02T00:00:00Z",
      },
    ];

    const calc = calculateBudget({
      budget,
      expenses: [],
      transactions: txs,
      asOfDate: "2026-12-02",
    });
    const forecast = calculateSpendingForecast(calc, txs);
    // 2 spend days, total 30000 => avg 15000/day; 4 remaining days => 60000 projected; balance 120000 - 60000 = 60000
    expect(forecast.avgDailyBurn).toBe(15000);
    expect(forecast.projectedRemainingSpend).toBe(60000);
    expect(forecast.projectedEndBalance).toBe(60000);
    expect(forecast.status).toBe("on_track");

    const recap = calculateMonthlyRecap("2026-12", budget, txs, []);
    expect(recap.totalIncome).toBe(50000);
    expect(recap.totalExpenses).toBe(30000);
    expect(recap.netSaved).toBe(20000);
    expect(recap.savingsRatePct).toBe(40);
    expect(recap.topCategory).toEqual({ name: "Food", amount: 20000, sharePct: 67 });
    expect(recap.biggestExpense?.description).toBe("Team Dinner");
    expect(recap.activeDaysCount).toBe(2);
    expect(recap.transactionCount).toBe(3);
  });
});

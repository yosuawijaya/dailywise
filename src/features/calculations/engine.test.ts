import { describe, expect, it } from "vitest";
import { aggregateByCurrency, calculateBudget } from "./engine";
import type { Budget, Expense, Transaction } from "@/types/domain";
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
});

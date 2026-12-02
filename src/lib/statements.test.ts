import { describe, expect, it } from "vitest";
import {
  buildFinancialStatements,
  buildFinancialStatementsHtml,
  getAvailableReportYears,
} from "@/lib/statements";
import { calculateBudget } from "@/features/calculations/engine";
import type { Budget, Expense, Transaction } from "@/types/domain";

const wallet: Budget = {
  id: "w-1",
  name: "Personal Wallet",
  currency: "USD",
  totalAmount: 100000, // $1,000.00 opening capital
  startDate: "2026-01-01",
  endDate: "2026-12-31",
  activeDays: [1, 2, 3, 4, 5, 6, 0],
  reservePercentage: 10,
  isDefault: true,
  status: "active",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const plannedExpenses: Expense[] = [
  {
    id: "e-1",
    budgetId: "w-1",
    name: "Cloud Hosting",
    type: "fixed",
    category: "Bills",
    fixedAmount: 15000, // $150.00 unpaid fixed liability
    minimumAmount: 0,
    expectedAmount: 0,
    maximumAmount: 0,
    frequency: "once",
    schedule: "Annual",
    totalOccurrences: 1,
    completedOccurrences: 0,
    actualAmount: 0,
    nextDueDate: "2026-12-20",
    status: "pending",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
];

const txs: Transaction[] = [
  {
    id: "t-1",
    budgetId: "w-1",
    expenseId: null,
    amount: 250000, // +$2,500.00 in 2026
    category: "Salary",
    type: "income",
    description: "Internship stipend",
    date: "2026-06-15",
    createdAt: "2026-06-15T00:00:00.000Z",
    updatedAt: "2026-06-15T00:00:00.000Z",
  },
  {
    id: "t-2",
    budgetId: "w-1",
    expenseId: null,
    amount: 80000, // -$800.00 in 2026
    category: "Food",
    type: "expense",
    description: "Groceries",
    date: "2026-09-10",
    createdAt: "2026-09-10T00:00:00.000Z",
    updatedAt: "2026-09-10T00:00:00.000Z",
  },
  {
    id: "t-3",
    budgetId: "w-1",
    expenseId: null,
    amount: 50000, // +$500.00 in 2025 (excluded from 2026 Income Statement)
    category: "Gift",
    type: "income",
    description: "2025 Gift",
    date: "2025-12-25",
    createdAt: "2025-12-25T00:00:00.000Z",
    updatedAt: "2025-12-25T00:00:00.000Z",
  },
];

describe("Financial Statements (Income Statement & Statement of Financial Position)", () => {
  it("lists unique years newest first", () => {
    expect(getAvailableReportYears(txs, [wallet], "2026-12-02")).toEqual(["2026", "2025"]);
  });

  it("computes yearly Income Statement and balanced Statement of Financial Position", () => {
    const calc = calculateBudget({
      budget: wallet,
      expenses: plannedExpenses,
      transactions: txs,
      asOfDate: "2026-12-02",
    });

    const pkg = buildFinancialStatements({
      periodKind: "yearly",
      periodKey: "2026",
      budgets: [wallet],
      transactions: txs,
      calculationsById: { [wallet.id]: calc },
      asOfDate: "2026-12-02",
      generatedAt: "2026-12-02T12:00:00.000Z",
    });

    expect(pkg.currencies).toHaveLength(1);
    const usd = pkg.currencies[0];

    // 2026 Income Statement: Revenue = 250000, Expenses = 80000, Net Income = 170000
    expect(usd.incomeStatement.totalRevenue).toBe(250000);
    expect(usd.incomeStatement.totalExpenses).toBe(80000);
    expect(usd.incomeStatement.netIncome).toBe(170000);
    expect(usd.incomeStatement.savingsRatePct).toBe(68);

    // Balance Sheet as of 2026-12-02:
    // Cash = 100000 (opening) + 300000 (lifetime income) - 80000 (expenses) = 320000
    // Liabilities = 15000 (planned fixed payable)
    // Net Worth = 320000 - 15000 = 305000
    // Accounting equation: Assets (320000) === Liabilities (15000) + Net Worth (305000)
    expect(usd.financialPosition.totalAssets).toBe(320000);
    expect(usd.financialPosition.totalLiabilities).toBe(15000);
    expect(usd.financialPosition.totalNetWorth).toBe(305000);
    expect(usd.financialPosition.totalLiabilitiesAndNetWorth).toBe(
      usd.financialPosition.totalAssets
    );

    const html = buildFinancialStatementsHtml(pkg, "both", {
      numberFormat: "standard",
      showDecimals: true,
    });
    expect(html).toContain("Income Statement");
    expect(html).toContain("Statement of Financial Position");
    expect(html).toContain("For the Year Ended December 31, 2026");
    expect(html).toContain("Accounting Equation Verified");
  });
});

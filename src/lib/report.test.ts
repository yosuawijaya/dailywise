import { describe, expect, it } from "vitest";
import {
  buildMonthlyReportData,
  buildMonthlyReportHtml,
  getAvailableReportMonths,
} from "@/lib/report";
import { calculateBudget } from "@/features/calculations/engine";
import type { Budget, Transaction } from "@/types/domain";

const hkdBudget: Budget = {
  id: "b-hkd",
  name: "Weekly HKD",
  currency: "HKD",
  totalAmount: 100000, // HK$1,000.00
  startDate: "2026-12-01",
  endDate: "2026-12-31",
  activeDays: [1, 2, 3, 4, 5, 6, 0],
  reservePercentage: 10,
  isDefault: true,
  status: "active",
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
};

const idrBudget: Budget = {
  id: "b-idr",
  name: "Jakarta Trip",
  currency: "IDR",
  totalAmount: 2000000, // Rp2,000,000
  startDate: "2026-12-01",
  endDate: "2026-12-31",
  activeDays: [1, 2, 3, 4, 5, 6, 0],
  reservePercentage: 10,
  status: "active",
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
};

const transactions: Transaction[] = [
  {
    id: "t1",
    budgetId: "b-hkd",
    expenseId: null,
    amount: 5500, // HK$55
    category: "Food",
    type: "expense",
    description: "Lunch",
    date: "2026-12-02",
    createdAt: "2026-12-02T05:00:00.000Z",
    updatedAt: "2026-12-02T05:00:00.000Z",
  },
  {
    id: "t2",
    budgetId: "b-hkd",
    expenseId: null,
    amount: 4500, // HK$45
    category: "Health",
    type: "reserve_usage",
    description: "Pharmacy",
    date: "2026-12-05",
    createdAt: "2026-12-05T05:00:00.000Z",
    updatedAt: "2026-12-05T05:00:00.000Z",
  },
  {
    id: "t3",
    budgetId: "b-idr",
    expenseId: null,
    amount: 150000, // Rp150,000
    category: "Transportation",
    type: "expense",
    description: "Airport train",
    date: "2026-12-03",
    createdAt: "2026-12-03T05:00:00.000Z",
    updatedAt: "2026-12-03T05:00:00.000Z",
  },
  {
    id: "t4",
    budgetId: "b-hkd",
    expenseId: null,
    amount: 9900,
    category: "Food",
    type: "expense",
    description: "November dinner",
    date: "2026-11-28",
    createdAt: "2026-11-28T05:00:00.000Z",
    updatedAt: "2026-11-28T05:00:00.000Z",
  },
];

describe("Monthly PDF Report", () => {
  it("lists unique months newest first including today", () => {
    const months = getAvailableReportMonths(transactions, [hkdBudget, idrBudget], "2026-12-02");
    expect(months).toEqual(["2026-12", "2026-11"]);
  });

  it("filters by month and separates currencies without mixing sums", () => {
    const budgets = [hkdBudget, idrBudget];
    const calculationsById = {
      "b-hkd": calculateBudget({
        budget: hkdBudget,
        expenses: [],
        transactions,
        asOfDate: "2026-12-02",
      }),
      "b-idr": calculateBudget({
        budget: idrBudget,
        expenses: [],
        transactions,
        asOfDate: "2026-12-02",
      }),
    };

    const report = buildMonthlyReportData({
      month: "2026-12",
      budgets,
      transactions,
      calculationsById,
      generatedAt: "2026-12-31T10:00:00.000Z",
    });

    expect(report.totalTransactions).toBe(3);
    expect(report.currencySummaries).toHaveLength(2);

    const hkd = report.currencySummaries.find((s) => s.currency === "HKD")!;
    expect(hkd.totalSpent).toBe(10000); // 5500 + 4500 (Nov tx excluded)
    expect(hkd.regularSpent).toBe(5500);
    expect(hkd.reserveSpent).toBe(4500);
    expect(hkd.categoryTotals).toEqual([
      { category: "Food", amount: 5500, percentage: 55 },
      { category: "Health", amount: 4500, percentage: 45 },
    ]);

    const idr = report.currencySummaries.find((s) => s.currency === "IDR")!;
    expect(idr.totalSpent).toBe(150000);
    expect(idr.transactionCount).toBe(1);

    const html = buildMonthlyReportHtml(report, {
      numberFormat: "standard",
      showDecimals: false,
    });
    expect(html).toContain("December 2026");
    expect(html).toContain("Weekly HKD");
    expect(html).toContain("Airport train");
    expect(html).not.toContain("November dinner");
  });
});

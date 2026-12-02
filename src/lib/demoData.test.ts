import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { clearAllData, createBudget, createTransaction, db } from "@/lib/db";
import { clearDemoData, loadDemoData } from "@/lib/demoData";
import { calculateBudget } from "@/features/calculations/engine";

describe("Presentation Demo Data (Isolated & Reversible)", () => {
  beforeEach(async () => {
    await clearAllData();
  });

  it("populates consistent figures and removes only demo records while preserving real user data", async () => {
    // 1. Seed a real user wallet + transaction first
    const userBudget = await createBudget({
      name: "My Real Savings",
      currency: "HKD",
      totalAmount: 50000,
      startDate: "2026-12-01",
      endDate: "2026-12-31",
      activeDays: [1, 2, 3, 4, 5, 6, 0],
      reservePercentage: 10,
      isDefault: true,
    });
    await createTransaction({
      budgetId: userBudget.id,
      amount: 5000,
      category: "Food",
      type: "expense",
      description: "Real lunch",
      date: "2026-12-02",
    });

    // 2. Load presentation demo data alongside real data
    await loadDemoData();

    const allBudgets = await db.budgets.toArray();
    const allExpenses = await db.expenses.toArray();
    const allTxs = await db.transactions.toArray();

    expect(allBudgets).toHaveLength(3); // 1 real + 2 demo

    // Verify Personal Wallet (USD) hand-calculated figures:
    // Initial $1,500 + Income $7,850 - Expenses $3,228 = $6,122.00 (612200 cents)
    const demoUsd = allBudgets.find((b) => b.id === "demo-wallet-personal")!;
    const usdCalc = calculateBudget({
      budget: demoUsd,
      expenses: allExpenses,
      transactions: allTxs,
      asOfDate: "2026-12-02",
    });
    expect(usdCalc.totalIncome).toBe(785000);
    expect(usdCalc.actualExpenses).toBe(322800);
    expect(usdCalc.currentBalance).toBe(612200);
    expect(usdCalc.safeDailyBudget).toBe(16700); // $167/day

    // Verify Tokyo Study Trip (JPY) figures:
    // Initial ¥120,000 + Income ¥30,000 - Expenses ¥11,000 = ¥139,000
    const demoJpy = allBudgets.find((b) => b.id === "demo-wallet-tokyo")!;
    const jpyCalc = calculateBudget({
      budget: demoJpy,
      expenses: allExpenses,
      transactions: allTxs,
      asOfDate: "2026-12-02",
    });
    expect(jpyCalc.totalIncome).toBe(30000);
    expect(jpyCalc.actualExpenses).toBe(11000);
    expect(jpyCalc.currentBalance).toBe(139000);

    // 3. Remove demo data — real user data must remain 100% intact
    await clearDemoData();

    const remainingBudgets = await db.budgets.toArray();
    const remainingTxs = await db.transactions.toArray();
    expect(remainingBudgets).toHaveLength(1);
    expect(remainingBudgets[0].id).toBe(userBudget.id);
    expect(remainingTxs).toHaveLength(1);
    expect(remainingTxs[0].description).toBe("Real lunch");
  });
});

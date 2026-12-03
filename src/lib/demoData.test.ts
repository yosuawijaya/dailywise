import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import {
  clearAllData,
  createBudget,
  createMonthlyBudget,
  createTransaction,
  db,
} from "@/lib/db";
import { clearDemoData, loadDemoData } from "@/lib/demoData";
import { calculateBudget } from "@/features/calculations/engine";

describe("Presentation Demo Data (Isolated & Reversible)", () => {
  beforeEach(async () => {
    await clearAllData();
  });

  it("populates Phase 1 & 2 demo records and removes only demo data while preserving real user data", async () => {
    // 1. Seed a real user wallet, transaction, and monthly budget first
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
    const userMb = await createMonthlyBudget({
      period: "2026-12",
      currency: "HKD",
      allocatedAmount: 80000,
    });

    // 2. Load presentation demo data alongside real data
    await loadDemoData();

    const allBudgets = await db.budgets.toArray();
    const allExpenses = await db.expenses.toArray();
    const allTxs = await db.transactions.toArray();
    const allTransfers = await db.transfers.toArray();
    const allMonthlyBudgets = await db.monthlyBudgets.toArray();
    const allCategoryLimits = await db.categoryLimits.toArray();

    expect(allBudgets).toHaveLength(4); // 1 real + 3 demo (Personal, Savings Reserve, Tokyo)
    expect(allTransfers).toHaveLength(1);
    expect(allMonthlyBudgets).toHaveLength(3); // 1 real + 2 demo
    expect(allCategoryLimits).toHaveLength(2);

    // Verify Personal Wallet (USD) hand-calculated figures:
    // Initial $1,500 + Income $7,850 - TransferOut $300 - Expenses $3,228 = $5,822.00 (582200 cents)
    const demoUsd = allBudgets.find((b) => b.id === "demo-wallet-personal")!;
    const usdCalc = calculateBudget({
      budget: demoUsd,
      expenses: allExpenses,
      transactions: allTxs,
      transfers: allTransfers,
      asOfDate: "2026-12-02",
    });
    expect(usdCalc.totalIncome).toBe(785000);
    expect(usdCalc.transfersOut).toBe(30000);
    expect(usdCalc.actualExpenses).toBe(322800);
    expect(usdCalc.currentBalance).toBe(582200);
    expect(usdCalc.safeDailyBudget).toBe(15800); // ($5,822 - $540 = $5,282 * 0.9 = $4,753.80 / 30 = $158/day)

    // Verify Savings Reserve (USD) with fixed $500 reserve & +$300 transfer in:
    // Initial $2,000 + TransferIn $300 = $2,300; Spendable = $2,300 - $500 = $1,800 / 30 = $60/day
    const demoSavings = allBudgets.find((b) => b.id === "demo-wallet-savings")!;
    const savingsCalc = calculateBudget({
      budget: demoSavings,
      expenses: allExpenses,
      transactions: allTxs,
      transfers: allTransfers,
      asOfDate: "2026-12-02",
    });
    expect(savingsCalc.transfersIn).toBe(30000);
    expect(savingsCalc.totalIncome).toBe(0);
    expect(savingsCalc.currentBalance).toBe(230000);
    expect(savingsCalc.scenarios.high.reserveAmount).toBe(50000);
    expect(savingsCalc.safeDailyBudget).toBe(6000);

    // Verify Tokyo Study Trip (JPY): Initial ¥120,000 + Income ¥30,000 - Expenses ¥11,000 = ¥139,000
    const demoJpy = allBudgets.find((b) => b.id === "demo-wallet-tokyo")!;
    const jpyCalc = calculateBudget({
      budget: demoJpy,
      expenses: allExpenses,
      transactions: allTxs,
      transfers: allTransfers,
      asOfDate: "2026-12-02",
    });
    expect(jpyCalc.totalIncome).toBe(30000);
    expect(jpyCalc.actualExpenses).toBe(11000);
    expect(jpyCalc.currentBalance).toBe(139000);

    // 3. Remove demo data; real user records across all tables must remain 100% intact
    await clearDemoData();

    const remainingBudgets = await db.budgets.toArray();
    const remainingTxs = await db.transactions.toArray();
    const remainingTransfers = await db.transfers.toArray();
    const remainingMbs = await db.monthlyBudgets.toArray();
    const remainingCls = await db.categoryLimits.toArray();

    expect(remainingBudgets).toHaveLength(1);
    expect(remainingBudgets[0].id).toBe(userBudget.id);
    expect(remainingTxs).toHaveLength(1);
    expect(remainingTxs[0].description).toBe("Real lunch");
    expect(remainingTransfers).toHaveLength(0);
    expect(remainingMbs).toHaveLength(1);
    expect(remainingMbs[0].id).toBe(userMb.id);
    expect(remainingCls).toHaveLength(0);
  });
});

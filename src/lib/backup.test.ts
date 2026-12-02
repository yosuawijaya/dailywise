import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import {
  clearAllData,
  createBudget,
  createExpense,
  db,
  deleteTransaction,
  recordActualForExpense,
} from "./db";
import {
  buildTransactionsCsv,
  exportBackupPayload,
  restoreBackupPayload,
  validateBackupJson,
} from "./backup";
import { toMinorUnits } from "./currency";

describe("IndexedDB & Backup/Restore", () => {
  beforeEach(async () => {
    await clearAllData();
  });

  it("atomically records and reverts actual expense transactions", async () => {
    const budget = await createBudget({
      name: "School Budget",
      currency: "HKD",
      totalAmount: toMinorUnits(225, "HKD"),
      startDate: "2026-12-02",
      endDate: "2026-12-05",
      activeDays: [3, 4, 5, 6],
      reservePercentage: 10,
    });

    const expense = await createExpense({
      budgetId: budget.id,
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
      nextDueDate: "2026-12-02",
    });

    const tx = await recordActualForExpense({
      expenseId: expense.id,
      amount: toMinorUnits(25, "HKD"),
      date: "2026-12-02",
    });

    const afterRecord = await db.expenses.get(expense.id);
    expect(afterRecord?.completedOccurrences).toBe(1);
    expect(afterRecord?.actualAmount).toBe(2500);
    expect(afterRecord?.status).toBe("partial");

    await deleteTransaction(tx.id);
    const afterDelete = await db.expenses.get(expense.id);
    expect(afterDelete?.completedOccurrences).toBe(0);
    expect(afterDelete?.actualAmount).toBe(0);
    expect(afterDelete?.status).toBe("pending");
  });

  it("validates, exports, restores JSON backups and generates CSV", async () => {
    const budget = await createBudget({
      name: "Travel Budget",
      currency: "USD",
      totalAmount: toMinorUnits(500, "USD"),
      startDate: "2026-12-01",
      endDate: "2026-12-10",
      activeDays: [0, 1, 2, 3, 4, 5, 6],
      reservePercentage: 10,
    });

    const expense = await createExpense({
      budgetId: budget.id,
      name: "Metro Pass",
      type: "fixed",
      category: "Transportation",
      fixedAmount: toMinorUnits(35, "USD"),
      minimumAmount: 0,
      expectedAmount: 0,
      maximumAmount: 0,
      frequency: "once",
      schedule: "One-time",
      totalOccurrences: 1,
      nextDueDate: "2026-12-02",
    });

    const tx = await recordActualForExpense({
      expenseId: expense.id,
      amount: toMinorUnits(35, "USD"),
      date: "2026-12-02",
    });

    const payload = await exportBackupPayload();
    const raw = JSON.stringify(payload);

    const validation = validateBackupJson(raw);
    expect(validation.valid).toBe(true);
    expect(validation.summary?.budgetCount).toBe(1);
    expect(validation.summary?.expenseCount).toBe(1);
    expect(validation.summary?.transactionCount).toBe(1);

    await clearAllData();
    expect(await db.budgets.count()).toBe(0);

    await restoreBackupPayload(validation.payload!);
    expect(await db.budgets.count()).toBe(1);
    expect(await db.expenses.count()).toBe(1);
    expect(await db.transactions.count()).toBe(1);

    const csv = buildTransactionsCsv([tx], { [budget.id]: budget });
    expect(csv).toContain("Date,Budget,Currency,Amount,Category,Type,Description");
    expect(csv).toContain("Travel Budget,USD,35,Transportation,Expense,Metro Pass");
  });

  it("rejects backup JSON with broken budget references", () => {
    const broken = JSON.stringify({
      app: "Dailywise",
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      data: {
        budgets: [],
        expenses: [{ id: "e1", budgetId: "missing-budget", name: "Ghost" }],
        transactions: [],
        settings: [],
      },
    });
    const res = validateBackupJson(broken);
    expect(res.valid).toBe(false);
    expect(res.errors[0]).toContain("missing budget");
  });
});

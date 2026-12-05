import "fake-indexeddb/auto";
import Dexie from "dexie";
import { beforeEach, describe, expect, it } from "vitest";
import {
  clearAllData,
  contributeToSavingsGoal,
  createBudget,
  createCategoryLimit,
  createCustomCategory,
  createExpense,
  createMonthlyBudget,
  createSavingsGoal,
  createTransfer,
  db,
  deleteCategoryLimit,
  deleteCustomCategory,
  deleteMonthlyBudget,
  deleteSavingsGoal,
  deleteTransaction,
  deleteTransfer,
  recordActualForExpense,
  updateCategoryLimit,
  updateCustomCategory,
  updateMonthlyBudget,
  updateSavingsGoal,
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

  it("migrates Dexie schema v1 to v2 while preserving existing v1 data", async () => {
    const dbName = `DailywiseMigrationTest_${Date.now()}`;

    // Step 1: Create and populate a v1 database
    const v1 = new Dexie(dbName);
    v1.version(1).stores({
      budgets: "id, status, currency, isDefault, startDate, endDate, updatedAt",
      expenses: "id, budgetId, type, status, nextDueDate, updatedAt",
      transactions: "id, budgetId, expenseId, type, category, date, createdAt",
      settings: "id",
    });
    await v1.open();
    await v1.table("budgets").add({
      id: "legacy-b1",
      name: "Legacy Wallet",
      description: "",
      currency: "HKD",
      totalAmount: 10000,
      startDate: "2026-12-01",
      endDate: "2026-12-10",
      activeDays: [0, 1, 2, 3, 4, 5, 6],
      reservePercentage: 10,
      status: "active",
      isDefault: true,
      createdAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-01T00:00:00.000Z",
    });
    v1.close();

    // Step 2: Re-open with v2 schema (transfers + categories added)
    const v2 = new Dexie(dbName);
    v2.version(1).stores({
      budgets: "id, status, currency, isDefault, startDate, endDate, updatedAt",
      expenses: "id, budgetId, type, status, nextDueDate, updatedAt",
      transactions: "id, budgetId, expenseId, type, category, date, createdAt",
      settings: "id",
    });
    v2.version(2).stores({
      budgets: "id, status, currency, isDefault, startDate, endDate, updatedAt",
      expenses: "id, budgetId, type, status, nextDueDate, updatedAt",
      transactions: "id, budgetId, expenseId, type, category, date, createdAt",
      transfers: "id, fromBudgetId, toBudgetId, currency, date, createdAt",
      categories: "id, name, kind, createdAt",
      settings: "id",
    });
    await v2.open();

    const preserved = await v2.table("budgets").get("legacy-b1");
    expect(preserved?.name).toBe("Legacy Wallet");
    expect(preserved?.totalAmount).toBe(10000);
    expect(await v2.table("transfers").count()).toBe(0);
    expect(await v2.table("categories").count()).toBe(0);

    await v2.delete();
  });

  it("enforces same-currency transfer guard and supports backup/restore of v2 transfers & categories", async () => {
    const usdMain = await createBudget({
      name: "Main Bank",
      accountType: "bank",
      currency: "USD",
      totalAmount: toMinorUnits(1000, "USD"),
      startDate: "2026-12-01",
      endDate: "2026-12-31",
      activeDays: [0, 1, 2, 3, 4, 5, 6],
      reservePercentage: 10,
    });
    const usdSavings = await createBudget({
      name: "Savings",
      accountType: "savings",
      currency: "USD",
      totalAmount: toMinorUnits(500, "USD"),
      startDate: "2026-12-01",
      endDate: "2026-12-31",
      activeDays: [0, 1, 2, 3, 4, 5, 6],
      reservePercentage: 10,
    });
    const hkdCash = await createBudget({
      name: "HK Cash",
      accountType: "cash",
      currency: "HKD",
      totalAmount: toMinorUnits(500, "HKD"),
      startDate: "2026-12-01",
      endDate: "2026-12-31",
      activeDays: [0, 1, 2, 3, 4, 5, 6],
      reservePercentage: 10,
    });

    // Multi-currency transfer rejected
    await expect(
      createTransfer({
        fromBudgetId: usdMain.id,
        toBudgetId: hkdCash.id,
        amount: 5000,
        date: "2026-12-02",
      })
    ).rejects.toThrow(/different currencies/i);

    // Same-account transfer rejected
    await expect(
      createTransfer({
        fromBudgetId: usdMain.id,
        toBudgetId: usdMain.id,
        amount: 5000,
        date: "2026-12-02",
      })
    ).rejects.toThrow(/different/i);

    // Same-currency transfer succeeds
    const tr = await createTransfer({
      fromBudgetId: usdMain.id,
      toBudgetId: usdSavings.id,
      amount: toMinorUnits(200, "USD"),
      date: "2026-12-02",
      notes: "Reserve top-up",
    });
    expect(tr.currency).toBe("USD");
    expect(tr.amount).toBe(20000);

    // Custom category CRUD
    const cat = await createCustomCategory({ name: "Coffee", kind: "expense" });
    await expect(createCustomCategory({ name: "coffee", kind: "expense" })).rejects.toThrow(
      /already exists/i
    );
    await updateCustomCategory(cat.id, { name: "Specialty Coffee" });

    // Backup & restore roundtrip includes transfers & categories
    const payload = await exportBackupPayload();
    const validation = validateBackupJson(JSON.stringify(payload));
    expect(validation.valid).toBe(true);
    expect(validation.summary?.transferCount).toBe(1);
    expect(validation.summary?.categoryCount).toBe(1);

    await clearAllData();
    await restoreBackupPayload(validation.payload!);
    expect(await db.transfers.count()).toBe(1);
    expect(await db.categories.count()).toBe(1);
    const restoredCat = await db.categories.get(cat.id);
    expect(restoredCat?.name).toBe("Specialty Coffee");

    await deleteTransfer(tr.id);
    await deleteCustomCategory(cat.id);
    expect(await db.transfers.count()).toBe(0);
    expect(await db.categories.count()).toBe(0);
  });

  it("restores legacy v1 JSON backups without transfers or categories", async () => {
    const legacyV1Json = JSON.stringify({
      app: "Dailywise",
      schemaVersion: 1,
      exportedAt: "2026-11-01T00:00:00.000Z",
      data: {
        budgets: [
          {
            id: "v1-b1",
            name: "V1 Budget",
            description: "",
            currency: "USD",
            totalAmount: 30000,
            startDate: "2026-11-01",
            endDate: "2026-11-30",
            activeDays: [0, 1, 2, 3, 4, 5, 6],
            reservePercentage: 10,
            status: "active",
            isDefault: true,
            createdAt: "2026-11-01T00:00:00.000Z",
            updatedAt: "2026-11-01T00:00:00.000Z",
          },
        ],
        expenses: [],
        transactions: [],
        settings: [],
      },
    });

    const validation = validateBackupJson(legacyV1Json);
    expect(validation.valid).toBe(true);
    expect(validation.summary?.schemaVersion).toBe(1);
    expect(validation.summary?.transferCount).toBe(0);
    expect(validation.summary?.categoryCount).toBe(0);

    await restoreBackupPayload(validation.payload!);
    expect(await db.budgets.count()).toBe(1);
    expect(await db.transfers.count()).toBe(0);
    expect(await db.categories.count()).toBe(0);
  });

  it("supports Phase 2 monthly budgets, category limits CRUD, and v3 backup/restore", async () => {
    const mb = await createMonthlyBudget({
      period: "2026-12",
      currency: "USD",
      allocatedAmount: toMinorUnits(1500, "USD"),
      notes: "December target",
    });
    await expect(
      createMonthlyBudget({
        period: "2026-12",
        currency: "USD",
        allocatedAmount: toMinorUnits(1200, "USD"),
      })
    ).rejects.toThrow(/already exists/i);

    await updateMonthlyBudget(mb.id, { allocatedAmount: toMinorUnits(1800, "USD") });

    const cl = await createCategoryLimit({
      period: "2026-12",
      currency: "USD",
      category: "Food",
      limitAmount: toMinorUnits(400, "USD"),
      warningThreshold: 75,
    });
    await updateCategoryLimit(cl.id, { limitAmount: toMinorUnits(450, "USD") });

    const payload = await exportBackupPayload();
    const validation = validateBackupJson(JSON.stringify(payload));
    expect(validation.valid).toBe(true);
    expect(validation.summary?.schemaVersion).toBe(4);
    expect(validation.summary?.monthlyBudgetCount).toBe(1);
    expect(validation.summary?.categoryLimitCount).toBe(1);

    await clearAllData();
    await restoreBackupPayload(validation.payload!);
    const restoredMb = await db.monthlyBudgets.get(mb.id);
    const restoredCl = await db.categoryLimits.get(cl.id);
    expect(restoredMb?.allocatedAmount).toBe(180000);
    expect(restoredCl?.limitAmount).toBe(45000);
    expect(restoredCl?.warningThreshold).toBe(75);

    await deleteMonthlyBudget(mb.id);
    await deleteCategoryLimit(cl.id);
    expect(await db.monthlyBudgets.count()).toBe(0);
    expect(await db.categoryLimits.count()).toBe(0);
  });

  it("supports Savings Goals CRUD, contributions, and v4 backup/restore roundtrip", async () => {
    const goal = await createSavingsGoal({
      name: "Japan Trip",
      currency: "USD",
      targetAmount: toMinorUnits(2000, "USD"),
      savedAmount: toMinorUnits(500, "USD"),
      targetDate: "2027-06-01",
    });
    expect(goal.status).toBe("active");

    const afterContrib = await contributeToSavingsGoal(goal.id, toMinorUnits(1500, "USD"));
    expect(afterContrib.savedAmount).toBe(200000);
    expect(afterContrib.status).toBe("completed");

    await updateSavingsGoal(goal.id, { name: "Kyoto Trip" });

    const payload = await exportBackupPayload();
    const validation = validateBackupJson(JSON.stringify(payload));
    expect(validation.valid).toBe(true);
    expect(validation.summary?.savingsGoalCount).toBe(1);

    await clearAllData();
    await restoreBackupPayload(validation.payload!);
    const restored = await db.savingsGoals.get(goal.id);
    expect(restored?.name).toBe("Kyoto Trip");
    expect(restored?.savedAmount).toBe(200000);

    await deleteSavingsGoal(goal.id);
    expect(await db.savingsGoals.count()).toBe(0);
  });
});

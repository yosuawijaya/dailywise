import Dexie, { type EntityTable } from "dexie";
import type {
  AppSettings,
  Budget,
  CategoryLimit,
  CurrencyCode,
  CustomCategory,
  Expense,
  ExpenseStatus,
  MonthlyBudget,
  SavingsGoal,
  SavingsGoalStatus,
  Transaction,
  TransactionCategory,
  TransactionType,
  Transfer,
} from "@/types/domain";
import { generateId } from "@/lib/utils";
import { getTodayISO } from "@/lib/date";

export const SCHEMA_VERSION = 4;

export class DailywiseDB extends Dexie {
  budgets!: EntityTable<Budget, "id">;
  expenses!: EntityTable<Expense, "id">;
  transactions!: EntityTable<Transaction, "id">;
  settings!: EntityTable<AppSettings, "id">;
  transfers!: EntityTable<Transfer, "id">;
  categories!: EntityTable<CustomCategory, "id">;
  monthlyBudgets!: EntityTable<MonthlyBudget, "id">;
  categoryLimits!: EntityTable<CategoryLimit, "id">;
  savingsGoals!: EntityTable<SavingsGoal, "id">;

  constructor() {
    super("DailywiseDB");
    this.version(1).stores({
      budgets: "id, status, currency, startDate, endDate, updatedAt",
      expenses: "id, budgetId, type, status, nextDueDate, updatedAt",
      transactions: "id, budgetId, expenseId, category, type, date, createdAt",
      settings: "id",
    });
    this.version(2).stores({
      budgets: "id, status, currency, startDate, endDate, updatedAt",
      expenses: "id, budgetId, type, status, nextDueDate, updatedAt",
      transactions: "id, budgetId, expenseId, category, type, date, createdAt",
      settings: "id",
      transfers: "id, fromBudgetId, toBudgetId, currency, date, createdAt",
      categories: "id, name, kind, createdAt",
    });
    this.version(3).stores({
      budgets: "id, status, currency, startDate, endDate, updatedAt",
      expenses: "id, budgetId, type, status, nextDueDate, updatedAt",
      transactions: "id, budgetId, expenseId, category, type, date, createdAt",
      settings: "id",
      transfers: "id, fromBudgetId, toBudgetId, currency, date, createdAt",
      categories: "id, name, kind, createdAt",
      monthlyBudgets: "id, period, currency, budgetId, updatedAt",
      categoryLimits: "id, period, currency, category, updatedAt",
    });
    this.version(SCHEMA_VERSION).stores({
      budgets: "id, status, currency, startDate, endDate, updatedAt",
      expenses: "id, budgetId, type, status, nextDueDate, updatedAt",
      transactions: "id, budgetId, expenseId, category, type, date, createdAt",
      settings: "id",
      transfers: "id, fromBudgetId, toBudgetId, currency, date, createdAt",
      categories: "id, name, kind, createdAt",
      monthlyBudgets: "id, period, currency, budgetId, updatedAt",
      categoryLimits: "id, period, currency, category, updatedAt",
      savingsGoals: "id, currency, status, targetDate, updatedAt",
    });
  }
}

export const db = new DailywiseDB();

export const DEFAULT_SETTINGS: AppSettings = {
  id: "default",
  defaultCurrency: "HKD",
  defaultReservePercentage: 10,
  theme: "dark",
  preferences: {
    numberFormat: "standard",
    showDecimals: false,
  },
  updatedAt: new Date(0).toISOString(),
};

export async function ensureSettings(): Promise<AppSettings> {
  const existing = await db.settings.get("default");
  if (existing) return existing;
  const fresh: AppSettings = {
    ...DEFAULT_SETTINGS,
    updatedAt: new Date().toISOString(),
  };
  await db.settings.put(fresh);
  return fresh;
}

export async function updateSettings(
  patch: Partial<Omit<AppSettings, "id" | "updatedAt">>
): Promise<AppSettings> {
  const current = await ensureSettings();
  const next: AppSettings = {
    ...current,
    ...patch,
    preferences: {
      ...current.preferences,
      ...(patch.preferences ?? {}),
    },
    updatedAt: new Date().toISOString(),
  };
  await db.settings.put(next);
  return next;
}

export type CreateBudgetInput = Omit<Budget, "id" | "status" | "createdAt" | "updatedAt">;

export async function createBudget(input: CreateBudgetInput): Promise<Budget> {
  const now = new Date().toISOString();
  const budget: Budget = {
    ...input,
    id: generateId(),
    status: "active",
    createdAt: now,
    updatedAt: now,
  };

  await db.transaction("rw", db.budgets, async () => {
    const existingActive = await db.budgets.where("status").equals("active").count();
    if (budget.isDefault || existingActive === 0) {
      await db.budgets.toCollection().modify({ isDefault: false });
      budget.isDefault = true;
    }
    await db.budgets.add(budget);
  });

  return budget;
}

export async function updateBudget(
  id: string,
  patch: Partial<Omit<Budget, "id" | "createdAt">>
): Promise<void> {
  await db.transaction("rw", db.budgets, async () => {
    if (patch.isDefault) {
      await db.budgets.toCollection().modify({ isDefault: false });
    }
    await db.budgets.update(id, {
      ...patch,
      updatedAt: new Date().toISOString(),
    });
  });
}

export async function setDefaultBudget(id: string): Promise<void> {
  await db.transaction("rw", db.budgets, async () => {
    await db.budgets.toCollection().modify({ isDefault: false });
    await db.budgets.update(id, {
      isDefault: true,
      updatedAt: new Date().toISOString(),
    });
  });
}

export async function archiveBudget(id: string): Promise<void> {
  await db.transaction("rw", db.budgets, async () => {
    await db.budgets.update(id, {
      status: "archived",
      isDefault: false,
      updatedAt: new Date().toISOString(),
    });
    const remainingActive = await db.budgets.where("status").equals("active").toArray();
    if (remainingActive.length > 0 && !remainingActive.some((b) => b.isDefault)) {
      await db.budgets.update(remainingActive[0].id, { isDefault: true });
    }
  });
}

export async function restoreBudget(id: string): Promise<void> {
  await db.budgets.update(id, {
    status: "active",
    updatedAt: new Date().toISOString(),
  });
}

export async function deleteBudgetCascade(id: string): Promise<void> {
  await db.transaction("rw", [db.budgets, db.expenses, db.transactions, db.transfers], async () => {
    await db.expenses.where("budgetId").equals(id).delete();
    await db.transactions.where("budgetId").equals(id).delete();
    await db.transfers.where("fromBudgetId").equals(id).delete();
    await db.transfers.where("toBudgetId").equals(id).delete();
    await db.budgets.delete(id);

    const remainingActive = await db.budgets.where("status").equals("active").toArray();
    if (remainingActive.length > 0 && !remainingActive.some((b) => b.isDefault)) {
      await db.budgets.update(remainingActive[0].id, { isDefault: true });
    }
  });
}

export type CreateExpenseInput = Omit<
  Expense,
  "id" | "completedOccurrences" | "actualAmount" | "status" | "createdAt" | "updatedAt"
>;

export async function createExpense(input: CreateExpenseInput): Promise<Expense> {
  const budget = await db.budgets.get(input.budgetId);
  if (!budget) {
    throw new Error("Referenced budget does not exist.");
  }

  if (input.type === "estimated") {
    if (
      input.minimumAmount > input.expectedAmount ||
      input.expectedAmount > input.maximumAmount
    ) {
      throw new Error("Expected amount must be between minimum and maximum amounts.");
    }
  }

  const now = new Date().toISOString();
  const expense: Expense = {
    ...input,
    id: generateId(),
    totalOccurrences: Math.max(1, Math.floor(input.totalOccurrences || 1)),
    completedOccurrences: 0,
    actualAmount: 0,
    status: "pending",
    createdAt: now,
    updatedAt: now,
  };

  await db.expenses.add(expense);
  return expense;
}

export async function updateExpense(
  id: string,
  patch: Partial<Omit<Expense, "id" | "budgetId" | "createdAt">>
): Promise<void> {
  const existing = await db.expenses.get(id);
  if (!existing) throw new Error("Expense not found.");

  const nextMin = patch.minimumAmount ?? existing.minimumAmount;
  const nextExp = patch.expectedAmount ?? existing.expectedAmount;
  const nextMax = patch.maximumAmount ?? existing.maximumAmount;
  const nextType = patch.type ?? existing.type;

  if (nextType === "estimated" && (nextMin > nextExp || nextExp > nextMax)) {
    throw new Error("Expected amount must be between minimum and maximum amounts.");
  }

  const totalOcc = Math.max(1, Math.floor(patch.totalOccurrences ?? existing.totalOccurrences));
  const completedOcc = Math.min(
    totalOcc,
    Math.max(0, Math.floor(patch.completedOccurrences ?? existing.completedOccurrences))
  );

  let status: ExpenseStatus = patch.status ?? existing.status;
  if (patch.status === undefined) {
    if (completedOcc === 0) status = "pending";
    else if (completedOcc >= totalOcc) status = nextType === "fixed" ? "paid" : "completed";
    else status = "partial";
  }

  await db.expenses.update(id, {
    ...patch,
    totalOccurrences: totalOcc,
    completedOccurrences: completedOcc,
    status,
    updatedAt: new Date().toISOString(),
  });
}

export async function deleteExpense(id: string): Promise<void> {
  await db.transaction("rw", db.expenses, db.transactions, async () => {
    // Preserve historical transactions while unlinking the deleted expense
    await db.transactions.where("expenseId").equals(id).modify({ expenseId: null });
    await db.expenses.delete(id);
  });
}

export interface RecordActualExpenseInput {
  expenseId: string;
  amount: number;
  date?: string;
  description?: string;
}

/**
 * Atomically record an actual transaction for a fixed or estimated expense,
 * advancing completedOccurrences so the occurrence is removed from future estimates.
 */
export async function recordActualForExpense(
  input: RecordActualExpenseInput
): Promise<Transaction> {
  const now = new Date().toISOString();
  let createdTx!: Transaction;

  await db.transaction("rw", db.expenses, db.transactions, async () => {
    const expense = await db.expenses.get(input.expenseId);
    if (!expense) {
      throw new Error("Expense not found.");
    }

    const nextCompleted = Math.min(
      expense.totalOccurrences,
      expense.completedOccurrences + 1
    );
    const nextStatus: ExpenseStatus =
      nextCompleted >= expense.totalOccurrences
        ? expense.type === "fixed"
          ? "paid"
          : "completed"
        : "partial";

    createdTx = {
      id: generateId(),
      budgetId: expense.budgetId,
      expenseId: expense.id,
      amount: Math.max(0, Math.round(input.amount)),
      category: expense.category,
      type: "expense",
      description:
        input.description?.trim() ||
        (expense.totalOccurrences > 1
          ? `${expense.name} (${nextCompleted}/${expense.totalOccurrences})`
          : expense.name),
      date: input.date || getTodayISO(),
      createdAt: now,
      updatedAt: now,
    };

    await db.transactions.add(createdTx);
    await db.expenses.update(expense.id, {
      completedOccurrences: nextCompleted,
      actualAmount: expense.actualAmount + createdTx.amount,
      status: nextStatus,
      updatedAt: now,
    });
  });

  return createdTx;
}

export interface CreateTransactionInput {
  budgetId: string;
  expenseId?: string | null;
  amount: number;
  category: TransactionCategory;
  type?: TransactionType;
  description: string;
  notes?: string;
  date: string;
}

export async function createTransaction(
  input: CreateTransactionInput
): Promise<Transaction> {
  const budget = await db.budgets.get(input.budgetId);
  if (!budget) {
    throw new Error("Referenced budget does not exist.");
  }

  const now = new Date().toISOString();
  const tx: Transaction = {
    id: generateId(),
    budgetId: input.budgetId,
    expenseId: input.expenseId ?? null,
    amount: Math.max(0, Math.round(input.amount)),
    category: input.category,
    type: input.type ?? "expense",
    description: input.description.trim() || input.category,
    notes: input.notes?.trim() || undefined,
    date: input.date || getTodayISO(),
    createdAt: now,
    updatedAt: now,
  };

  await db.transactions.add(tx);
  return tx;
}

export async function updateTransaction(
  id: string,
  patch: Partial<Omit<Transaction, "id" | "createdAt">>
): Promise<void> {
  const now = new Date().toISOString();

  await db.transaction("rw", db.transactions, db.expenses, async () => {
    const existing = await db.transactions.get(id);
    if (!existing) throw new Error("Transaction not found.");

    const nextAmount =
      patch.amount !== undefined ? Math.max(0, Math.round(patch.amount)) : existing.amount;

    if (existing.expenseId && nextAmount !== existing.amount) {
      const expense = await db.expenses.get(existing.expenseId);
      if (expense) {
        const diff = nextAmount - existing.amount;
        await db.expenses.update(expense.id, {
          actualAmount: Math.max(0, expense.actualAmount + diff),
          updatedAt: now,
        });
      }
    }

    await db.transactions.update(id, {
      ...patch,
      amount: nextAmount,
      updatedAt: now,
    });
  });
}

export async function deleteTransaction(id: string): Promise<void> {
  const now = new Date().toISOString();

  await db.transaction("rw", db.transactions, db.expenses, async () => {
    const existing = await db.transactions.get(id);
    if (!existing) return;

    if (existing.expenseId) {
      const expense = await db.expenses.get(existing.expenseId);
      if (expense) {
        const nextCompleted = Math.max(0, expense.completedOccurrences - 1);
        const nextActual = Math.max(0, expense.actualAmount - existing.amount);
        const nextStatus: ExpenseStatus =
          nextCompleted === 0
            ? "pending"
            : nextCompleted >= expense.totalOccurrences
              ? expense.type === "fixed"
                ? "paid"
                : "completed"
              : "partial";

        await db.expenses.update(expense.id, {
          completedOccurrences: nextCompleted,
          actualAmount: nextActual,
          status: nextStatus,
          updatedAt: now,
        });
      }
    }

    await db.transactions.delete(id);
  });
}

export async function restoreTransaction(tx: Transaction): Promise<void> {
  const now = new Date().toISOString();

  await db.transaction("rw", db.transactions, db.expenses, async () => {
    const existing = await db.transactions.get(tx.id);
    if (existing) return;

    if (tx.expenseId) {
      const expense = await db.expenses.get(tx.expenseId);
      if (expense) {
        const nextCompleted = Math.min(
          expense.totalOccurrences,
          expense.completedOccurrences + 1
        );
        const nextActual = expense.actualAmount + tx.amount;
        const nextStatus: ExpenseStatus =
          nextCompleted >= expense.totalOccurrences
            ? expense.type === "fixed"
              ? "paid"
              : "completed"
            : "partial";

        await db.expenses.update(expense.id, {
          completedOccurrences: nextCompleted,
          actualAmount: nextActual,
          status: nextStatus,
          updatedAt: now,
        });
      }
    }

    await db.transactions.put({ ...tx, updatedAt: now });
  });
}

export interface CreateTransferInput {
  fromBudgetId: string;
  toBudgetId: string;
  amount: number;
  date: string;
  notes?: string;
}

/**
 * Transfer funds between two owned wallets of the same currency.
 * Transfers adjust both account balances without counting as income or expenses.
 */
export async function createTransfer(input: CreateTransferInput): Promise<Transfer> {
  if (input.fromBudgetId === input.toBudgetId) {
    throw new Error("Source and destination accounts must be different.");
  }
  const roundedAmount = Math.round(input.amount);
  if (!Number.isFinite(roundedAmount) || roundedAmount <= 0) {
    throw new Error("Transfer amount must be greater than zero.");
  }

  let created!: Transfer;
  await db.transaction("rw", [db.budgets, db.transfers], async () => {
    const fromBudget = await db.budgets.get(input.fromBudgetId);
    const toBudget = await db.budgets.get(input.toBudgetId);
    if (!fromBudget || !toBudget) {
      throw new Error("Both source and destination accounts must exist.");
    }
    if (fromBudget.currency !== toBudget.currency) {
      throw new Error(
        `Transfers between different currencies (${fromBudget.currency} to ${toBudget.currency}) are not supported yet.`
      );
    }

    const now = new Date().toISOString();
    created = {
      id: generateId(),
      fromBudgetId: fromBudget.id,
      toBudgetId: toBudget.id,
      currency: fromBudget.currency,
      amount: roundedAmount,
      date: input.date || getTodayISO(),
      notes: input.notes?.trim() || undefined,
      createdAt: now,
      updatedAt: now,
    };
    await db.transfers.add(created);
  });

  return created;
}

export async function deleteTransfer(id: string): Promise<void> {
  await db.transfers.delete(id);
}

export async function createCustomCategory(input: {
  name: string;
  kind: "expense" | "income";
}): Promise<CustomCategory> {
  const trimmed = input.name.trim();
  if (!trimmed) {
    throw new Error("Category name cannot be empty.");
  }
  const existing = await db.categories
    .where("kind")
    .equals(input.kind)
    .filter((c) => c.name.toLowerCase() === trimmed.toLowerCase())
    .first();
  if (existing) {
    throw new Error(`Category "${trimmed}" already exists.`);
  }

  const now = new Date().toISOString();
  const cat: CustomCategory = {
    id: generateId(),
    name: trimmed,
    kind: input.kind,
    createdAt: now,
    updatedAt: now,
  };
  await db.categories.add(cat);
  return cat;
}

export async function updateCustomCategory(
  id: string,
  patch: { name?: string; kind?: "expense" | "income" }
): Promise<void> {
  const existing = await db.categories.get(id);
  if (!existing) throw new Error("Category not found.");

  const nextName = (patch.name ?? existing.name).trim();
  const nextKind = patch.kind ?? existing.kind;
  if (!nextName) throw new Error("Category name cannot be empty.");

  const duplicate = await db.categories
    .where("kind")
    .equals(nextKind)
    .filter((c) => c.id !== id && c.name.toLowerCase() === nextName.toLowerCase())
    .first();
  if (duplicate) {
    throw new Error(`Category "${nextName}" already exists.`);
  }

  await db.categories.update(id, {
    name: nextName,
    kind: nextKind,
    updatedAt: new Date().toISOString(),
  });
}

export async function deleteCustomCategory(id: string): Promise<void> {
  await db.categories.delete(id);
}

export interface CreateMonthlyBudgetInput {
  period: string;
  currency: CurrencyCode;
  budgetId?: string | null;
  allocatedAmount: number;
  notes?: string;
}

export async function createMonthlyBudget(
  input: CreateMonthlyBudgetInput
): Promise<MonthlyBudget> {
  if (!/^\d{4}-\d{2}$/.test(input.period)) {
    throw new Error("Budget period must be in YYYY-MM format.");
  }
  const roundedAmount = Math.round(input.allocatedAmount);
  if (!Number.isFinite(roundedAmount) || roundedAmount <= 0) {
    throw new Error("Monthly budget amount must be greater than zero.");
  }

  const scopedBudgetId = input.budgetId || null;
  const duplicate = await db.monthlyBudgets
    .where("period")
    .equals(input.period)
    .filter(
      (mb) =>
        mb.currency === input.currency &&
        (mb.budgetId || null) === scopedBudgetId
    )
    .first();
  if (duplicate) {
    throw new Error(
      `A monthly budget for ${input.period} (${input.currency}) already exists.`
    );
  }

  const now = new Date().toISOString();
  const created: MonthlyBudget = {
    id: generateId(),
    period: input.period,
    currency: input.currency,
    budgetId: scopedBudgetId,
    allocatedAmount: roundedAmount,
    notes: input.notes?.trim() || undefined,
    createdAt: now,
    updatedAt: now,
  };
  await db.monthlyBudgets.add(created);
  return created;
}

export async function updateMonthlyBudget(
  id: string,
  patch: Partial<Omit<MonthlyBudget, "id" | "createdAt">>
): Promise<void> {
  const existing = await db.monthlyBudgets.get(id);
  if (!existing) throw new Error("Monthly budget not found.");

  const nextPeriod = patch.period ?? existing.period;
  if (!/^\d{4}-\d{2}$/.test(nextPeriod)) {
    throw new Error("Budget period must be in YYYY-MM format.");
  }
  const nextAmount =
    patch.allocatedAmount !== undefined
      ? Math.round(patch.allocatedAmount)
      : existing.allocatedAmount;
  if (!Number.isFinite(nextAmount) || nextAmount <= 0) {
    throw new Error("Monthly budget amount must be greater than zero.");
  }

  await db.monthlyBudgets.update(id, {
    ...patch,
    period: nextPeriod,
    allocatedAmount: nextAmount,
    notes: patch.notes !== undefined ? patch.notes.trim() || undefined : existing.notes,
    updatedAt: new Date().toISOString(),
  });
}

export async function deleteMonthlyBudget(id: string): Promise<void> {
  await db.monthlyBudgets.delete(id);
}

export interface CreateCategoryLimitInput {
  period: string;
  currency: CurrencyCode;
  category: TransactionCategory;
  limitAmount: number;
  warningThreshold?: number;
}

export async function createCategoryLimit(
  input: CreateCategoryLimitInput
): Promise<CategoryLimit> {
  if (!/^\d{4}-\d{2}$/.test(input.period)) {
    throw new Error("Limit period must be in YYYY-MM format.");
  }
  const roundedLimit = Math.round(input.limitAmount);
  if (!Number.isFinite(roundedLimit) || roundedLimit <= 0) {
    throw new Error("Category limit amount must be greater than zero.");
  }
  const threshold = Math.min(100, Math.max(1, Math.round(input.warningThreshold ?? 80)));

  const duplicate = await db.categoryLimits
    .where("period")
    .equals(input.period)
    .filter(
      (cl) =>
        cl.currency === input.currency &&
        cl.category.toLowerCase() === input.category.toLowerCase()
    )
    .first();
  if (duplicate) {
    throw new Error(
      `A spending limit for "${input.category}" in ${input.period} (${input.currency}) already exists.`
    );
  }

  const now = new Date().toISOString();
  const created: CategoryLimit = {
    id: generateId(),
    period: input.period,
    currency: input.currency,
    category: input.category,
    limitAmount: roundedLimit,
    warningThreshold: threshold,
    createdAt: now,
    updatedAt: now,
  };
  await db.categoryLimits.add(created);
  return created;
}

export async function updateCategoryLimit(
  id: string,
  patch: Partial<Omit<CategoryLimit, "id" | "createdAt">>
): Promise<void> {
  const existing = await db.categoryLimits.get(id);
  if (!existing) throw new Error("Category limit not found.");

  const nextLimit =
    patch.limitAmount !== undefined
      ? Math.round(patch.limitAmount)
      : existing.limitAmount;
  if (!Number.isFinite(nextLimit) || nextLimit <= 0) {
    throw new Error("Category limit amount must be greater than zero.");
  }
  const nextThreshold =
    patch.warningThreshold !== undefined
      ? Math.min(100, Math.max(1, Math.round(patch.warningThreshold)))
      : existing.warningThreshold;

  await db.categoryLimits.update(id, {
    ...patch,
    limitAmount: nextLimit,
    warningThreshold: nextThreshold,
    updatedAt: new Date().toISOString(),
  });
}

export async function deleteCategoryLimit(id: string): Promise<void> {
  await db.categoryLimits.delete(id);
}

export interface CreateSavingsGoalInput {
  name: string;
  currency: CurrencyCode;
  targetAmount: number;
  savedAmount?: number;
  targetDate?: string;
  linkedBudgetId?: string | null;
  notes?: string;
}

export async function createSavingsGoal(
  input: CreateSavingsGoalInput
): Promise<SavingsGoal> {
  const trimmedName = input.name.trim();
  if (!trimmedName) throw new Error("Goal name cannot be empty.");
  const targetAmount = Math.round(input.targetAmount);
  if (!Number.isFinite(targetAmount) || targetAmount <= 0) {
    throw new Error("Target amount must be greater than zero.");
  }
  const savedAmount = Math.max(0, Math.round(input.savedAmount ?? 0));
  const status: SavingsGoalStatus = savedAmount >= targetAmount ? "completed" : "active";
  const now = new Date().toISOString();

  const created: SavingsGoal = {
    id: generateId(),
    name: trimmedName,
    currency: input.currency,
    targetAmount,
    savedAmount,
    targetDate: input.targetDate || undefined,
    linkedBudgetId: input.linkedBudgetId || null,
    status,
    notes: input.notes?.trim() || undefined,
    createdAt: now,
    updatedAt: now,
  };
  await db.savingsGoals.add(created);
  return created;
}

export async function updateSavingsGoal(
  id: string,
  patch: Partial<Omit<SavingsGoal, "id" | "createdAt">>
): Promise<void> {
  const existing = await db.savingsGoals.get(id);
  if (!existing) throw new Error("Savings goal not found.");

  const nextName = (patch.name ?? existing.name).trim();
  if (!nextName) throw new Error("Goal name cannot be empty.");
  const nextTarget =
    patch.targetAmount !== undefined ? Math.round(patch.targetAmount) : existing.targetAmount;
  if (!Number.isFinite(nextTarget) || nextTarget <= 0) {
    throw new Error("Target amount must be greater than zero.");
  }
  const nextSaved =
    patch.savedAmount !== undefined
      ? Math.max(0, Math.round(patch.savedAmount))
      : existing.savedAmount;
  const nextStatus: SavingsGoalStatus =
    patch.status ?? (nextSaved >= nextTarget ? "completed" : "active");

  await db.savingsGoals.update(id, {
    ...patch,
    name: nextName,
    targetAmount: nextTarget,
    savedAmount: nextSaved,
    status: nextStatus,
    notes: patch.notes !== undefined ? patch.notes.trim() || undefined : existing.notes,
    updatedAt: new Date().toISOString(),
  });
}

export async function contributeToSavingsGoal(
  id: string,
  deltaAmount: number
): Promise<SavingsGoal> {
  const delta = Math.round(deltaAmount);
  if (!Number.isFinite(delta) || delta === 0) {
    throw new Error("Contribution amount must be non-zero.");
  }

  let updated!: SavingsGoal;
  await db.transaction("rw", db.savingsGoals, async () => {
    const existing = await db.savingsGoals.get(id);
    if (!existing) throw new Error("Savings goal not found.");

    const nextSaved = Math.max(0, existing.savedAmount + delta);
    const nextStatus: SavingsGoalStatus =
      nextSaved >= existing.targetAmount ? "completed" : "active";
    const now = new Date().toISOString();

    await db.savingsGoals.update(id, {
      savedAmount: nextSaved,
      status: nextStatus,
      updatedAt: now,
    });
    updated = { ...existing, savedAmount: nextSaved, status: nextStatus, updatedAt: now };
  });
  return updated;
}

export async function deleteSavingsGoal(id: string): Promise<void> {
  await db.savingsGoals.delete(id);
}

export async function clearAllData(): Promise<void> {
  await db.transaction(
    "rw",
    [
      db.budgets,
      db.expenses,
      db.transactions,
      db.settings,
      db.transfers,
      db.categories,
      db.monthlyBudgets,
      db.categoryLimits,
      db.savingsGoals,
    ],
    async () => {
      await db.budgets.clear();
      await db.expenses.clear();
      await db.transactions.clear();
      await db.settings.clear();
      await db.transfers.clear();
      await db.categories.clear();
      await db.monthlyBudgets.clear();
      await db.categoryLimits.clear();
      await db.savingsGoals.clear();
    }
  );
}

export async function createQuickStarterBudget(currency: CurrencyCode = "HKD"): Promise<Budget> {
  const today = getTodayISO();
  const d = new Date();
  d.setDate(d.getDate() + 6);
  const end = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return createBudget({
    name: "Weekly Budget",
    description: "",
    currency,
    totalAmount: 0,
    startDate: today,
    endDate: end,
    activeDays: [1, 2, 3, 4, 5, 6, 0],
    reservePercentage: 10,
    isDefault: true,
  });
}

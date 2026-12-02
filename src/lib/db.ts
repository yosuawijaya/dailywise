import Dexie, { type EntityTable } from "dexie";
import type {
  AppSettings,
  Budget,
  CurrencyCode,
  Expense,
  ExpenseStatus,
  Transaction,
  TransactionCategory,
  TransactionType,
} from "@/types/domain";
import { generateId } from "@/lib/utils";
import { getTodayISO } from "@/lib/date";

export const SCHEMA_VERSION = 1;

export class DailywiseDB extends Dexie {
  budgets!: EntityTable<Budget, "id">;
  expenses!: EntityTable<Expense, "id">;
  transactions!: EntityTable<Transaction, "id">;
  settings!: EntityTable<AppSettings, "id">;

  constructor() {
    super("DailywiseDB");
    this.version(SCHEMA_VERSION).stores({
      budgets: "id, status, currency, startDate, endDate, updatedAt",
      expenses: "id, budgetId, type, status, nextDueDate, updatedAt",
      transactions: "id, budgetId, expenseId, category, type, date, createdAt",
      settings: "id",
    });
  }
}

export const db = new DailywiseDB();

export const DEFAULT_SETTINGS: AppSettings = {
  id: "default",
  defaultCurrency: "HKD",
  defaultReservePercentage: 10,
  theme: "light",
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
  await db.transaction("rw", db.budgets, db.expenses, db.transactions, async () => {
    await db.expenses.where("budgetId").equals(id).delete();
    await db.transactions.where("budgetId").equals(id).delete();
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

export async function clearAllData(): Promise<void> {
  await db.transaction("rw", db.budgets, db.expenses, db.transactions, db.settings, async () => {
    await db.budgets.clear();
    await db.expenses.clear();
    await db.transactions.clear();
    await db.settings.clear();
  });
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

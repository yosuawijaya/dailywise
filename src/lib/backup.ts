import { db, SCHEMA_VERSION } from "@/lib/db";
import type {
  BackupPayload,
  Budget,
  CategoryLimit,
  CustomCategory,
  Expense,
  MonthlyBudget,
  SavingsGoal,
  Transaction,
  Transfer,
} from "@/types/domain";
import { fromMinorUnits } from "@/lib/currency";

export interface BackupValidationResult {
  valid: boolean;
  errors: string[];
  payload?: BackupPayload;
  summary?: {
    schemaVersion: number;
    exportedAt: string;
    budgetCount: number;
    expenseCount: number;
    transactionCount: number;
    transferCount: number;
    categoryCount: number;
    monthlyBudgetCount: number;
    categoryLimitCount: number;
    savingsGoalCount: number;
    settingsCount: number;
  };
}

export async function exportBackupPayload(): Promise<BackupPayload> {
  const [
    budgets,
    expenses,
    transactions,
    transfers,
    categories,
    monthlyBudgets,
    categoryLimits,
    savingsGoals,
    settings,
  ] = await Promise.all([
    db.budgets.toArray(),
    db.expenses.toArray(),
    db.transactions.toArray(),
    db.transfers.toArray(),
    db.categories.toArray(),
    db.monthlyBudgets.toArray(),
    db.categoryLimits.toArray(),
    db.savingsGoals.toArray(),
    db.settings.toArray(),
  ]);

  return {
    app: "Dailywise",
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    data: {
      budgets,
      expenses,
      transactions,
      transfers,
      categories,
      monthlyBudgets,
      categoryLimits,
      savingsGoals,
      settings,
    },
  };
}

export function validateBackupJson(rawText: string): BackupValidationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { valid: false, errors: ["File is not valid JSON."] };
  }

  if (!parsed || typeof parsed !== "object") {
    return { valid: false, errors: ["Backup root must be a JSON object."] };
  }

  const obj = parsed as Record<string, unknown>;
  const errors: string[] = [];

  if (obj.app !== "Dailywise") {
    errors.push('Backup file is missing the "Dailywise" application signature.');
  }

  if (typeof obj.schemaVersion !== "number" || obj.schemaVersion < 1) {
    errors.push("Invalid or missing schemaVersion.");
  } else if (obj.schemaVersion > SCHEMA_VERSION) {
    errors.push(
      `Backup schema version (${obj.schemaVersion}) is newer than this app supports (${SCHEMA_VERSION}).`
    );
  }

  if (!obj.data || typeof obj.data !== "object") {
    errors.push('Backup is missing the "data" object.');
    return { valid: false, errors };
  }

  const data = obj.data as Record<string, unknown>;
  if (!Array.isArray(data.budgets)) errors.push("Missing budgets array.");
  if (!Array.isArray(data.expenses)) errors.push("Missing expenses array.");
  if (!Array.isArray(data.transactions)) errors.push("Missing transactions array.");
  if (!Array.isArray(data.settings)) errors.push("Missing settings array.");

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  const budgets = data.budgets as Budget[];
  const expenses = data.expenses as Expense[];
  const transactions = data.transactions as Transaction[];
  const transfers = Array.isArray(data.transfers) ? (data.transfers as Transfer[]) : [];
  const categories = Array.isArray(data.categories) ? (data.categories as CustomCategory[]) : [];
  const monthlyBudgets = Array.isArray(data.monthlyBudgets)
    ? (data.monthlyBudgets as MonthlyBudget[])
    : [];
  const categoryLimits = Array.isArray(data.categoryLimits)
    ? (data.categoryLimits as CategoryLimit[])
    : [];
  const savingsGoals = Array.isArray(data.savingsGoals)
    ? (data.savingsGoals as SavingsGoal[])
    : [];

  const budgetIds = new Set<string>();
  for (const b of budgets) {
    if (!b || typeof b.id !== "string" || typeof b.name !== "string") {
      errors.push("One or more budget records are malformed.");
      break;
    }
    budgetIds.add(b.id);
  }

  for (const e of expenses) {
    if (!e || typeof e.id !== "string" || !budgetIds.has(e.budgetId)) {
      errors.push(`Expense "${e?.name ?? e?.id ?? "unknown"}" references a missing budget.`);
      break;
    }
  }

  for (const t of transactions) {
    if (!t || typeof t.id !== "string" || !budgetIds.has(t.budgetId)) {
      errors.push(`Transaction "${t?.description ?? t?.id ?? "unknown"}" references a missing budget.`);
      break;
    }
  }

  for (const tr of transfers) {
    if (
      !tr ||
      typeof tr.id !== "string" ||
      !budgetIds.has(tr.fromBudgetId) ||
      !budgetIds.has(tr.toBudgetId)
    ) {
      errors.push(`Transfer "${tr?.id ?? "unknown"}" references a missing account.`);
      break;
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  const payload = parsed as BackupPayload;
  return {
    valid: true,
    errors: [],
    payload,
    summary: {
      schemaVersion: payload.schemaVersion,
      exportedAt: payload.exportedAt,
      budgetCount: payload.data.budgets.length,
      expenseCount: payload.data.expenses.length,
      transactionCount: payload.data.transactions.length,
      transferCount: transfers.length,
      categoryCount: categories.length,
      monthlyBudgetCount: monthlyBudgets.length,
      categoryLimitCount: categoryLimits.length,
      savingsGoalCount: savingsGoals.length,
      settingsCount: payload.data.settings.length,
    },
  };
}

export async function restoreBackupPayload(payload: BackupPayload): Promise<void> {
  const transfers = payload.data.transfers ?? [];
  const categories = payload.data.categories ?? [];
  const monthlyBudgets = payload.data.monthlyBudgets ?? [];
  const categoryLimits = payload.data.categoryLimits ?? [];
  const savingsGoals = payload.data.savingsGoals ?? [];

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

      if (payload.data.budgets.length > 0) {
        await db.budgets.bulkAdd(payload.data.budgets);
      }
      if (payload.data.expenses.length > 0) {
        await db.expenses.bulkAdd(payload.data.expenses);
      }
      if (payload.data.transactions.length > 0) {
        await db.transactions.bulkAdd(payload.data.transactions);
      }
      if (transfers.length > 0) {
        await db.transfers.bulkAdd(transfers);
      }
      if (categories.length > 0) {
        await db.categories.bulkAdd(categories);
      }
      if (monthlyBudgets.length > 0) {
        await db.monthlyBudgets.bulkAdd(monthlyBudgets);
      }
      if (categoryLimits.length > 0) {
        await db.categoryLimits.bulkAdd(categoryLimits);
      }
      if (savingsGoals.length > 0) {
        await db.savingsGoals.bulkAdd(savingsGoals);
      }
      if (payload.data.settings.length > 0) {
        await db.settings.bulkPut(payload.data.settings);
      }
    }
  );
}

function escapeCsvCell(value: string): string {
  if (value.includes(",") || value.includes('"') || value.includes("\n")) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function buildTransactionsCsv(
  transactions: Transaction[],
  budgetsById: Record<string, Budget>
): string {
  const headers = ["Date", "Budget", "Currency", "Amount", "Category", "Type", "Description"];
  const rows = transactions
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((tx) => {
      const budget = budgetsById[tx.budgetId];
      const currency = budget?.currency ?? "USD";
      const majorAmount = fromMinorUnits(tx.amount, currency);
      return [
        tx.date,
        budget?.name ?? "Unknown Budget",
        currency,
        String(majorAmount),
        tx.category,
        tx.type === "income"
          ? "Income"
          : tx.type === "reserve_usage"
            ? "Reserve Usage"
            : "Expense",
        tx.description,
      ]
        .map(escapeCsvCell)
        .join(",");
    });

  return [headers.join(","), ...rows].join("\n");
}

import { db } from "@/lib/db";
import type { Budget, Expense, Transaction } from "@/types/domain";

export const DEMO_ID_PREFIX = "demo-";

export function isDemoId(id: string): boolean {
  return id.startsWith(DEMO_ID_PREFIX);
}

export function hasDemoData(budgets: Budget[], transactions: Transaction[]): boolean {
  return budgets.some((b) => isDemoId(b.id)) || transactions.some((t) => isDemoId(t.id));
}

export function buildDemoDataset(): {
  budgets: Budget[];
  expenses: Expense[];
  transactions: Transaction[];
} {
  const created = "2025-12-01T09:00:00.000Z";
  const updated = "2026-12-02T09:00:00.000Z";

  const personalWallet: Budget = {
    id: "demo-wallet-personal",
    name: "Personal Wallet",
    description: "Main everyday account for salary, bills, and living expenses",
    currency: "USD",
    totalAmount: 150000, // $1,500.00 opening balance
    startDate: "2026-12-01",
    endDate: "2026-12-31",
    activeDays: [1, 2, 3, 4, 5, 6, 0],
    reservePercentage: 10,
    cardTheme: "cobalt",
    isDefault: true,
    status: "active",
    createdAt: created,
    updatedAt: updated,
  };

  const travelWallet: Budget = {
    id: "demo-wallet-tokyo",
    name: "Tokyo Study Trip",
    description: "Exchange program transport, meals, and museum passes",
    currency: "JPY",
    totalAmount: 120000, // ¥120,000 opening balance
    startDate: "2026-12-01",
    endDate: "2026-12-20",
    activeDays: [1, 2, 3, 4, 5, 6, 0],
    reservePercentage: 10,
    cardTheme: "forest",
    isDefault: false,
    status: "active",
    createdAt: "2026-11-15T09:00:00.000Z",
    updatedAt: updated,
  };

  const expenses: Expense[] = [
    {
      id: "demo-exp-subscriptions",
      budgetId: personalWallet.id,
      name: "Cloud & Streaming Bundle",
      type: "fixed",
      category: "Bills",
      fixedAmount: 4500, // $45.00
      minimumAmount: 0,
      expectedAmount: 0,
      maximumAmount: 0,
      frequency: "once",
      schedule: "Monthly on the 18th",
      totalOccurrences: 1,
      completedOccurrences: 0,
      actualAmount: 0,
      nextDueDate: "2026-12-18",
      status: "pending",
      createdAt: updated,
      updatedAt: updated,
    },
    {
      id: "demo-exp-groceries",
      budgetId: personalWallet.id,
      name: "Weekly Groceries",
      type: "estimated",
      category: "Food",
      fixedAmount: 0,
      minimumAmount: 7000, // $70
      expectedAmount: 9500, // $95
      maximumAmount: 12000, // $120
      frequency: "weekly",
      schedule: "4 weekly trips",
      totalOccurrences: 4,
      completedOccurrences: 1,
      actualAmount: 8850, // $88.50 recorded
      nextDueDate: "2026-12-09",
      status: "partial",
      createdAt: updated,
      updatedAt: updated,
    },
    {
      id: "demo-exp-commute",
      budgetId: personalWallet.id,
      name: "Commute & Metro Pass",
      type: "estimated",
      category: "Transportation",
      fixedAmount: 0,
      minimumAmount: 2500, // $25
      expectedAmount: 3500, // $35
      maximumAmount: 4500, // $45
      frequency: "weekly",
      schedule: "4 weekly passes",
      totalOccurrences: 4,
      completedOccurrences: 1,
      actualAmount: 3200, // $32.00 recorded
      nextDueDate: "2026-12-08",
      status: "partial",
      createdAt: updated,
      updatedAt: updated,
    },
  ];

  const transactions: Transaction[] = [
    // --- Personal Wallet (USD) — Income ---
    {
      id: "demo-tx-inc-dec-salary",
      budgetId: personalWallet.id,
      expenseId: null,
      amount: 320000, // +$3,200.00
      category: "Salary",
      type: "income",
      description: "Monthly Salary, Studio North",
      date: "2026-12-01",
      createdAt: "2026-12-01T08:00:00.000Z",
      updatedAt: "2026-12-01T08:00:00.000Z",
    },
    {
      id: "demo-tx-inc-nov-freelance",
      budgetId: personalWallet.id,
      expenseId: null,
      amount: 65000, // +$650.00
      category: "Freelance",
      type: "income",
      description: "Brand Identity Sprint (Kova Coffee)",
      date: "2026-11-20",
      createdAt: "2026-11-20T14:30:00.000Z",
      updatedAt: "2026-11-20T14:30:00.000Z",
    },
    {
      id: "demo-tx-inc-nov-salary",
      budgetId: personalWallet.id,
      expenseId: null,
      amount: 320000, // +$3,200.00
      category: "Salary",
      type: "income",
      description: "Monthly Salary, Studio North",
      date: "2026-11-01",
      createdAt: "2026-11-01T08:00:00.000Z",
      updatedAt: "2026-11-01T08:00:00.000Z",
    },
    {
      id: "demo-tx-inc-2025-stipend",
      budgetId: personalWallet.id,
      expenseId: null,
      amount: 80000, // +$800.00
      category: "Allowance",
      type: "income",
      description: "Year-End Research Stipend",
      date: "2025-12-15",
      createdAt: "2025-12-15T10:00:00.000Z",
      updatedAt: "2025-12-15T10:00:00.000Z",
    },

    // --- Personal Wallet (USD) — Expenses ---
    {
      id: "demo-tx-exp-dec-groceries",
      budgetId: personalWallet.id,
      expenseId: "demo-exp-groceries",
      amount: 8850, // -$88.50
      category: "Food",
      type: "expense",
      description: "Trader Joe's Weekly Groceries (1/4)",
      date: "2026-12-02",
      createdAt: "2026-12-02T11:20:00.000Z",
      updatedAt: "2026-12-02T11:20:00.000Z",
    },
    {
      id: "demo-tx-exp-dec-coffee",
      budgetId: personalWallet.id,
      expenseId: null,
      amount: 1150, // -$11.50
      category: "Food",
      type: "expense",
      description: "Pour-Over Coffee & Croissant",
      date: "2026-12-02",
      createdAt: "2026-12-02T08:45:00.000Z",
      updatedAt: "2026-12-02T08:45:00.000Z",
    },
    {
      id: "demo-tx-exp-dec-metro",
      budgetId: personalWallet.id,
      expenseId: "demo-exp-commute",
      amount: 3200, // -$32.00
      category: "Transportation",
      type: "expense",
      description: "Metro Weekly Transit Pass (1/4)",
      date: "2026-12-01",
      createdAt: "2026-12-01T09:15:00.000Z",
      updatedAt: "2026-12-01T09:15:00.000Z",
    },
    {
      id: "demo-tx-exp-dec-rent",
      budgetId: personalWallet.id,
      expenseId: null,
      amount: 125000, // -$1,250.00
      category: "Bills",
      type: "expense",
      description: "Apartment Rent (December)",
      date: "2026-12-01",
      createdAt: "2026-12-01T08:10:00.000Z",
      updatedAt: "2026-12-01T08:10:00.000Z",
    },
    {
      id: "demo-tx-exp-nov-sweater",
      budgetId: personalWallet.id,
      expenseId: null,
      amount: 5900, // -$59.00
      category: "Shopping",
      type: "expense",
      description: "Uniqlo Merino Wool Sweater",
      date: "2026-11-28",
      createdAt: "2026-11-28T16:00:00.000Z",
      updatedAt: "2026-11-28T16:00:00.000Z",
    },
    {
      id: "demo-tx-exp-nov-cinema",
      budgetId: personalWallet.id,
      expenseId: null,
      amount: 4800, // -$48.00
      category: "Entertainment",
      type: "expense",
      description: "Evening Cinema & Ramen Dinner",
      date: "2026-11-24",
      createdAt: "2026-11-24T19:40:00.000Z",
      updatedAt: "2026-11-24T19:40:00.000Z",
    },
    {
      id: "demo-tx-exp-nov-internet",
      budgetId: personalWallet.id,
      expenseId: null,
      amount: 7500, // -$75.00
      category: "Bills",
      type: "expense",
      description: "Fiber Internet & Mobile Plan",
      date: "2026-11-18",
      createdAt: "2026-11-18T10:00:00.000Z",
      updatedAt: "2026-11-18T10:00:00.000Z",
    },
    {
      id: "demo-tx-exp-nov-dental",
      budgetId: personalWallet.id,
      expenseId: null,
      amount: 14000, // -$140.00
      category: "Health",
      type: "reserve_usage",
      description: "Dental Checkup & Cleaning",
      date: "2026-11-12",
      createdAt: "2026-11-12T14:00:00.000Z",
      updatedAt: "2026-11-12T14:00:00.000Z",
    },
    {
      id: "demo-tx-exp-nov-book",
      budgetId: personalWallet.id,
      expenseId: null,
      amount: 6400, // -$64.00
      category: "Education",
      type: "expense",
      description: "Financial Accounting Textbook",
      date: "2026-11-05",
      createdAt: "2026-11-05T13:15:00.000Z",
      updatedAt: "2026-11-05T13:15:00.000Z",
    },
    {
      id: "demo-tx-exp-nov-rent",
      budgetId: personalWallet.id,
      expenseId: null,
      amount: 125000, // -$1,250.00
      category: "Bills",
      type: "expense",
      description: "Apartment Rent (November)",
      date: "2026-11-01",
      createdAt: "2026-11-01T08:10:00.000Z",
      updatedAt: "2026-11-01T08:10:00.000Z",
    },
    {
      id: "demo-tx-exp-2025-gifts",
      budgetId: personalWallet.id,
      expenseId: null,
      amount: 21000, // -$210.00
      category: "Shopping",
      type: "expense",
      description: "Year-End Family Gifts",
      date: "2025-12-20",
      createdAt: "2025-12-20T15:00:00.000Z",
      updatedAt: "2025-12-20T15:00:00.000Z",
    },

    // --- Tokyo Study Trip (JPY) ---
    {
      id: "demo-tx-jpy-grant",
      budgetId: travelWallet.id,
      expenseId: null,
      amount: 30000, // +¥30,000
      category: "Allowance",
      type: "income",
      description: "University Travel Grant",
      date: "2026-12-01",
      createdAt: "2026-12-01T07:00:00.000Z",
      updatedAt: "2026-12-01T07:00:00.000Z",
    },
    {
      id: "demo-tx-jpy-train",
      budgetId: travelWallet.id,
      expenseId: null,
      amount: 6500, // -¥6,500
      category: "Transportation",
      type: "expense",
      description: "Narita Express & Suica Top-Up",
      date: "2026-12-02",
      createdAt: "2026-12-02T10:30:00.000Z",
      updatedAt: "2026-12-02T10:30:00.000Z",
    },
    {
      id: "demo-tx-jpy-ramen",
      budgetId: travelWallet.id,
      expenseId: null,
      amount: 2400, // -¥2,400
      category: "Food",
      type: "expense",
      description: "Shibuya Ramen & Matcha",
      date: "2026-12-02",
      createdAt: "2026-12-02T13:00:00.000Z",
      updatedAt: "2026-12-02T13:00:00.000Z",
    },
    {
      id: "demo-tx-jpy-museum",
      budgetId: travelWallet.id,
      expenseId: null,
      amount: 2100, // -¥2,100
      category: "Education",
      type: "expense",
      description: "21_21 Design Sight Exhibition Pass",
      date: "2026-12-01",
      createdAt: "2026-12-01T15:00:00.000Z",
      updatedAt: "2026-12-01T15:00:00.000Z",
    },
  ];

  return {
    budgets: [personalWallet, travelWallet],
    expenses,
    transactions,
  };
}

/**
 * Inserts or refreshes isolated `demo-*` presentation records without touching any real user data.
 */
export async function loadDemoData(): Promise<void> {
  const dataset = buildDemoDataset();
  await db.transaction("rw", db.budgets, db.expenses, db.transactions, async () => {
    const existingRealActive = await db.budgets
      .filter((b) => !isDemoId(b.id) && b.status === "active")
      .count();

    // If the user already has their own active budget, keep theirs as default
    const budgetsToPut = dataset.budgets.map((b) =>
      existingRealActive > 0 ? { ...b, isDefault: false } : b
    );

    await db.budgets.bulkPut(budgetsToPut);
    await db.expenses.bulkPut(dataset.expenses);
    await db.transactions.bulkPut(dataset.transactions);
  });
}

/**
 * Removes ONLY `demo-*` records. Real user budgets, expenses, and transactions are never modified.
 */
export async function clearDemoData(): Promise<void> {
  await db.transaction("rw", db.budgets, db.expenses, db.transactions, async () => {
    const demoBudgetIds = (await db.budgets.toArray())
      .filter((b) => isDemoId(b.id))
      .map((b) => b.id);
    const demoExpenseIds = (await db.expenses.toArray())
      .filter((e) => isDemoId(e.id) || isDemoId(e.budgetId))
      .map((e) => e.id);
    const demoTxIds = (await db.transactions.toArray())
      .filter((t) => isDemoId(t.id) || isDemoId(t.budgetId))
      .map((t) => t.id);

    if (demoTxIds.length > 0) await db.transactions.bulkDelete(demoTxIds);
    if (demoExpenseIds.length > 0) await db.expenses.bulkDelete(demoExpenseIds);
    if (demoBudgetIds.length > 0) await db.budgets.bulkDelete(demoBudgetIds);

    const remainingActive = await db.budgets.where("status").equals("active").toArray();
    if (remainingActive.length > 0 && !remainingActive.some((b) => b.isDefault)) {
      await db.budgets.update(remainingActive[0].id, { isDefault: true });
    }
  });
}

export async function resetDemoData(): Promise<void> {
  await clearDemoData();
  await loadDemoData();
}

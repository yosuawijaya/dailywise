export type CurrencyCode =
  | "HKD"
  | "USD"
  | "EUR"
  | "GBP"
  | "SGD"
  | "IDR"
  | "JPY"
  | "AUD"
  | "CAD"
  | "MYR"
  | "TWD"
  | "KRW";

export type BudgetStatus = "active" | "archived";

export type BudgetCardThemeId =
  | "obsidian"
  | "cobalt"
  | "forest"
  | "espresso"
  | "plum"
  | "ocean";

/** 0 = Sunday, 1 = Monday, ..., 6 = Saturday */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface Budget {
  id: string;
  name: string;
  description?: string;
  currency: CurrencyCode;
  /** Stored in integer minor units (e.g. cents for HKD/USD, whole units for JPY/IDR). */
  totalAmount: number;
  /** YYYY-MM-DD */
  startDate: string;
  /** YYYY-MM-DD */
  endDate: string;
  activeDays: Weekday[];
  /** 0 to 100 */
  reservePercentage: number;
  /** Visual wallet card preset; extensible for custom card images later. */
  cardTheme?: BudgetCardThemeId;
  isDefault?: boolean;
  status: BudgetStatus;
  createdAt: string;
  updatedAt: string;
}

export type ExpenseType = "fixed" | "estimated";

export type ExpenseFrequency = "once" | "daily" | "weekly" | "multiple";

export type ExpenseStatus = "pending" | "partial" | "completed" | "paid";

export type ExpenseCategory =
  | "Food"
  | "Transportation"
  | "Education"
  | "Shopping"
  | "Entertainment"
  | "Bills"
  | "Health"
  | "Other";

export type IncomeCategory =
  | "Salary"
  | "Freelance"
  | "Allowance"
  | "Gift"
  | "Investment"
  | "Other";

export type TransactionCategory = ExpenseCategory | IncomeCategory;

export const TRANSACTION_CATEGORIES: readonly ExpenseCategory[] = [
  "Food",
  "Transportation",
  "Education",
  "Shopping",
  "Entertainment",
  "Bills",
  "Health",
  "Other",
] as const;

export const INCOME_CATEGORIES: readonly IncomeCategory[] = [
  "Salary",
  "Freelance",
  "Allowance",
  "Gift",
  "Investment",
  "Other",
] as const;

export interface Expense {
  id: string;
  budgetId: string;
  name: string;
  type: ExpenseType;
  category: TransactionCategory;
  /** Integer minor units. Used when type === 'fixed'. */
  fixedAmount: number;
  /** Integer minor units per occurrence. Used when type === 'estimated'. */
  minimumAmount: number;
  /** Integer minor units per occurrence. Must be between minimumAmount and maximumAmount. */
  expectedAmount: number;
  /** Integer minor units per occurrence. */
  maximumAmount: number;
  frequency: ExpenseFrequency;
  schedule: string;
  /** Total planned occurrences within the budget period (>= 1). */
  totalOccurrences: number;
  /** Number of occurrences already recorded as actual transactions. */
  completedOccurrences: number;
  /** Sum of actual transaction minor units recorded against this expense. */
  actualAmount: number;
  /** YYYY-MM-DD */
  nextDueDate: string;
  status: ExpenseStatus;
  createdAt: string;
  updatedAt: string;
}

export type TransactionType = "expense" | "reserve_usage" | "income";

export interface Transaction {
  id: string;
  budgetId: string;
  expenseId: string | null;
  /** Integer minor units (always positive). */
  amount: number;
  category: TransactionCategory;
  type: TransactionType;
  description: string;
  /** YYYY-MM-DD */
  date: string;
  createdAt: string;
  updatedAt: string;
}

export type ThemePreference = "light" | "dark" | "system";
export type NumberFormatPreference = "standard" | "compact";

export interface AppSettings {
  id: "default";
  defaultCurrency: CurrencyCode;
  defaultReservePercentage: number;
  theme: ThemePreference;
  preferences: {
    numberFormat: NumberFormatPreference;
    showDecimals: boolean;
  };
  updatedAt: string;
}

export type ScenarioKey = "low" | "medium" | "high";

export interface ScenarioResult {
  scenario: ScenarioKey;
  /** Remaining future estimated expenses in minor units for this scenario. */
  remainingEstimatedExpenses: number;
  /** Remaining balance before emergency reserve: B - A - F - E (can be negative). */
  remainingBeforeReserve: number;
  /** Emergency reserve amount in minor units: round(max(0, Remaining) * R / 100). */
  reserveAmount: number;
  /** Spendable amount after reserve: max(0, Remaining - Reserve). */
  spendableAmount: number;
  /** Floor(Spendable / D) in minor units, rounded down to whole major units when D > 0, else 0. */
  dailyAllowance: number;
  /** True when remainingBeforeReserve < 0. */
  isOverBudget: boolean;
  /** Deficit in minor units (0 if not over budget). */
  deficitAmount: number;
}

export interface BudgetCalculation {
  budgetId: string;
  currency: CurrencyCode;
  /** B: Initial budget in minor units */
  initialBudget: number;
  /** I: Total recorded income added to this wallet in minor units */
  totalIncome: number;
  /** A: Total actual expenses paid (including reserve usage) in minor units */
  actualExpenses: number;
  /** Subset of A explicitly recorded as emergency reserve usage */
  reserveUsedAmount: number;
  /** Current cash left before subtracting future obligations: B + I - A */
  currentBalance: number;
  /** F: Remaining unpaid future fixed expenses in minor units */
  remainingFixedExpenses: number;
  /** R: Reserve percentage (0-100) */
  reservePercentage: number;
  /** D: Remaining active spending days in the budget period */
  remainingSpendingDays: number;
  /** Total active spending days across the full budget period */
  totalSpendingDays: number;
  /** Low, Medium, High scenario breakdowns */
  scenarios: Record<ScenarioKey, ScenarioResult>;
  /** Recommended safe daily budget (High / conservative scenario) */
  safeDailyBudget: number;
  /** Flexible daily budget (Medium / expected scenario) */
  flexibleDailyBudget: number;
  /** Budget utilization percentage (0-100+) based on actualExpenses / initialBudget */
  utilizationPercentage: number;
}

export interface BackupPayload {
  app: "Dailywise";
  schemaVersion: number;
  exportedAt: string;
  data: {
    budgets: Budget[];
    expenses: Expense[];
    transactions: Transaction[];
    settings: AppSettings[];
  };
}

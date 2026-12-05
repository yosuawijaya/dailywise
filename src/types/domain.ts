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

export type AccountType = "cash" | "bank" | "ewallet" | "savings" | "custom";

export const ACCOUNT_TYPE_OPTIONS: readonly { value: AccountType; label: string }[] = [
  { value: "cash", label: "Cash" },
  { value: "bank", label: "Bank Account" },
  { value: "ewallet", label: "E-Wallet" },
  { value: "savings", label: "Savings" },
  { value: "custom", label: "Custom" },
] as const;

export type BudgetCardThemeId =
  | "obsidian"
  | "cobalt"
  | "forest"
  | "espresso"
  | "plum"
  | "ocean";

/** 0 = Sunday, 1 = Monday, ..., 6 = Saturday */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type ReserveMethod = "percentage" | "fixed";

export interface Budget {
  id: string;
  name: string;
  description?: string;
  accountType?: AccountType;
  currency: CurrencyCode;
  /** Stored in integer minor units (e.g. cents for HKD/USD, whole units for JPY/IDR). */
  totalAmount: number;
  /** YYYY-MM-DD */
  startDate: string;
  /** YYYY-MM-DD */
  endDate: string;
  activeDays: Weekday[];
  /** Reserve calculation method. Defaults to "percentage" for backward compatibility. */
  reserveMethod?: ReserveMethod;
  /** 0 to 100 (used when reserveMethod is "percentage" or omitted) */
  reservePercentage: number;
  /** Integer minor units (used when reserveMethod is "fixed") */
  reserveFixedAmount?: number;
  /** Visual wallet card preset; extensible for custom card images later. */
  cardTheme?: BudgetCardThemeId;
  isDefault?: boolean;
  status: BudgetStatus;
  createdAt: string;
  updatedAt: string;
}

export type ExpenseType = "fixed" | "estimated";

export type ExpenseFrequency =
  | "once"
  | "daily"
  | "weekly"
  | "monthly"
  | "quarterly"
  | "yearly"
  | "multiple";

export type ExpenseStatus = "pending" | "partial" | "completed" | "paid";

export type ExpenseCategory =
  | "Food"
  | "Transportation"
  | "Shopping"
  | "Housing"
  | "Utilities"
  | "Entertainment"
  | "Health"
  | "Education"
  | "Subscriptions"
  | "Bills"
  | "Other";

export type IncomeCategory =
  | "Salary"
  | "Allowance"
  | "Freelance"
  | "Business"
  | "Gift"
  | "Investment"
  | "Other";

/** Default or user-defined custom category name. */
export type TransactionCategory = ExpenseCategory | IncomeCategory | (string & {});

export const TRANSACTION_CATEGORIES: readonly ExpenseCategory[] = [
  "Food",
  "Transportation",
  "Shopping",
  "Housing",
  "Utilities",
  "Entertainment",
  "Health",
  "Education",
  "Subscriptions",
  "Bills",
  "Other",
] as const;

export const INCOME_CATEGORIES: readonly IncomeCategory[] = [
  "Salary",
  "Allowance",
  "Freelance",
  "Business",
  "Gift",
  "Investment",
  "Other",
] as const;

export interface CustomCategory {
  id: string;
  name: string;
  kind: "expense" | "income";
  createdAt: string;
  updatedAt: string;
}

export interface Transfer {
  id: string;
  fromBudgetId: string;
  toBudgetId: string;
  currency: CurrencyCode;
  /** Integer minor units (always positive). */
  amount: number;
  /** YYYY-MM-DD */
  date: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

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
  notes?: string;
  /** YYYY-MM-DD */
  date: string;
  createdAt: string;
  updatedAt: string;
}

export interface MonthlyBudget {
  id: string;
  /** YYYY-MM (e.g. "2026-12") */
  period: string;
  currency: CurrencyCode;
  /** Optional wallet scope; null/undefined means all wallets in this currency. */
  budgetId?: string | null;
  /** Allocated spending budget in integer minor units. */
  allocatedAmount: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CategoryLimit {
  id: string;
  /** YYYY-MM (e.g. "2026-12") */
  period: string;
  currency: CurrencyCode;
  category: TransactionCategory;
  /** Maximum target spend in integer minor units. */
  limitAmount: number;
  /** Warning threshold percentage (1-100, default 80). */
  warningThreshold: number;
  createdAt: string;
  updatedAt: string;
}

export interface MonthlyBudgetCalculation {
  monthlyBudget: MonthlyBudget;
  actualExpenses: number;
  remainingAmount: number;
  utilizationPercentage: number;
  isOverBudget: boolean;
  exceededAmount: number;
}

export interface CategoryLimitCalculation {
  limit: CategoryLimit;
  actualSpent: number;
  remainingAmount: number;
  utilizationPercentage: number;
  status: "safe" | "warning" | "exceeded";
}

export type SavingsGoalStatus = "active" | "completed" | "paused";

export interface SavingsGoal {
  id: string;
  name: string;
  currency: CurrencyCode;
  /** Target amount in integer minor units. */
  targetAmount: number;
  /** Saved amount so far in integer minor units. */
  savedAmount: number;
  /** Optional YYYY-MM-DD target date. */
  targetDate?: string;
  /** Optional linked wallet ID for context. */
  linkedBudgetId?: string | null;
  status: SavingsGoalStatus;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SavingsGoalCalculation {
  goal: SavingsGoal;
  remainingAmount: number;
  progressPercentage: number;
  isCompleted: boolean;
  daysRemaining: number | null;
}

export type ThemePreference = "dark";
export type NumberFormatPreference = "standard" | "compact";

export interface AppSettings {
  id: "default";
  defaultCurrency: CurrencyCode;
  defaultReservePercentage: number;
  theme: ThemePreference;
  preferences: {
    numberFormat: NumberFormatPreference;
    showDecimals: boolean;
    hideBalances?: boolean;
    displayName?: string;
    showAccountSwitcherOnWallet?: boolean;
    showCategoryGridOnWallet?: boolean;
    quickPresetsEnabled?: boolean;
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
  /** Transfers received from other owned wallets (not counted as income) */
  transfersIn: number;
  /** Transfers sent to other owned wallets (not counted as expenses) */
  transfersOut: number;
  /** A: Total actual expenses paid (including reserve usage) in minor units */
  actualExpenses: number;
  /** Subset of A explicitly recorded as emergency reserve usage */
  reserveUsedAmount: number;
  /** Current cash left before subtracting future obligations: B + I + TransfersIn - TransfersOut - A */
  currentBalance: number;
  /** F: Remaining unpaid future fixed expenses in minor units */
  remainingFixedExpenses: number;
  /** Reserve method used for this wallet */
  reserveMethod: ReserveMethod;
  /** R: Reserve percentage (0-100) */
  reservePercentage: number;
  /** Fixed reserve amount in minor units (used when reserveMethod === "fixed") */
  reserveFixedAmount: number;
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
    transfers?: Transfer[];
    categories?: CustomCategory[];
    monthlyBudgets?: MonthlyBudget[];
    categoryLimits?: CategoryLimit[];
    savingsGoals?: SavingsGoal[];
  };
}

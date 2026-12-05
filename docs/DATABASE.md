# Database (IndexedDB via Dexie)

Source: `src/lib/db.ts`, types in `src/types/domain.ts`. DB name `DailywiseDB`, `SCHEMA_VERSION = 4`.

## Tables & indexes
| Table | Primary key | Indexed fields | Introduced |
|---|---|---|---|
| `budgets` | `id` | status, currency, startDate, endDate, updatedAt | v1 |
| `expenses` | `id` | budgetId, type, status, nextDueDate, updatedAt | v1 |
| `transactions` | `id` | budgetId, expenseId, category, type, date, createdAt | v1 |
| `settings` | `id` (always `"default"`) | — | v1 |
| `transfers` | `id` | fromBudgetId, toBudgetId, currency, date, createdAt | v2 |
| `categories` | `id` | name, kind, createdAt | v2 |
| `monthlyBudgets` | `id` | period, currency, budgetId, updatedAt | v3 |
| `categoryLimits` | `id` | period, currency, category, updatedAt | v3 |
| `savingsGoals` | `id` | currency, status, targetDate, updatedAt | v4 |

IDs from `generateId()` (`lib/utils.ts`). Dates `YYYY-MM-DD` (local); monthly periods `YYYY-MM`; timestamps ISO strings.

## Entities (money fields = integer minor units)
- **Budget**: name, description?, `accountType?` (`cash|bank|ewallet|savings|custom`), currency (12 codes: HKD USD EUR GBP SGD IDR JPY AUD CAD MYR TWD KRW), `totalAmount`, startDate, endDate, `activeDays: Weekday[]` (0=Sun), `reserveMethod?` (`percentage|fixed`, defaults to `percentage`), `reservePercentage` 0-100, `reserveFixedAmount?`, `cardTheme?`, `isDefault?`, status `active|archived`.
- **Expense**: budgetId, name, type `fixed|estimated`, category, `fixedAmount`, `minimumAmount <= expectedAmount <= maximumAmount` (per occurrence), frequency `once|daily|weekly|monthly|quarterly|yearly|multiple`, schedule (string), `totalOccurrences >= 1`, `completedOccurrences`, `actualAmount`, nextDueDate, status `pending|partial|completed|paid`.
- **Transaction**: budgetId, `expenseId | null`, `amount` (positive), category, type `expense|reserve_usage|income`, description, `notes?`, date.
- **Transfer**: fromBudgetId, toBudgetId, currency (must match both accounts), `amount` (positive), date, `notes?`.
- **CustomCategory**: name, kind `expense|income`.
- **MonthlyBudget**: `period` (`YYYY-MM`), currency, `budgetId?` (`null` = all wallets in currency), `allocatedAmount`, `notes?`.
- **CategoryLimit**: `period` (`YYYY-MM`), currency, category, `limitAmount`, `warningThreshold` (1-100, default 80).
- **AppSettings**: defaultCurrency (HKD), defaultReservePercentage (10), theme (`dark` — Dark Mode Only), preferences `{ numberFormat: standard|compact, showDecimals }`.

## Mutation rules (enforced in db.ts)
- **Default budget**: first active budget or `isDefault: true` becomes sole default; archive/delete reassigns default to another active budget.
- `deleteBudgetCascade` deletes its expenses, transactions, and transfers referencing it.
- `deleteExpense` keeps historical transactions, sets their `expenseId = null`.
- `createExpense`/`updateExpense` reject estimated min > expected > max violations.
- `recordActualForExpense` (atomic): adds transaction, `completedOccurrences + 1`, `actualAmount += amount`, updates status (`paid` / `completed` / `partial`) so paid items are never double-counted.
- `deleteTransaction` linked to an expense reverts occurrence count, actualAmount, status.
- `createTransfer`: validates distinct existing accounts, positive amount, and identical currency; never creates income or expense transactions.
- `createMonthlyBudget` / `createCategoryLimit`: prevent duplicate `(period, currency, scope/category)` entries; preserve historical `YYYY-MM` records independently.
- `clearAllData` wipes all 8 tables in a single transaction.

## Backup (`lib/backup.ts`)
- Payload `{ app: "Dailywise", schemaVersion: 3, exportedAt, data: { budgets, expenses, transactions, transfers, categories, monthlyBudgets, categoryLimits, settings } }`.
- Backward-compatible with v1 and v2 backup JSON files (`transfers`, `categories`, `monthlyBudgets`, `categoryLimits` default to `[]` if absent).
- `restoreBackupPayload` = full atomic replace across all 8 tables.

## Schema change checklist
Bump `SCHEMA_VERSION`, add new `this.version(n).stores(...)` without deleting old versions, update types, backup validation, tests, and this file.

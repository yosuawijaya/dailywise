# Database (IndexedDB via Dexie)

Source: `src/lib/db.ts`, types in `src/types/domain.ts`. DB name `DailywiseDB`, `SCHEMA_VERSION = 1`.

## Tables & indexes
| Table | Primary key | Indexed fields |
|---|---|---|
| `budgets` | `id` | status, currency, startDate, endDate, updatedAt |
| `expenses` | `id` | budgetId, type, status, nextDueDate, updatedAt |
| `transactions` | `id` | budgetId, expenseId, category, type, date, createdAt |
| `settings` | `id` (always `"default"`) | — |

IDs from `generateId()` (`lib/utils.ts`). Dates `YYYY-MM-DD` (local); timestamps ISO strings.

## Entities (money fields = integer minor units)
- **Budget**: name, description?, currency (12 codes: HKD USD EUR GBP SGD IDR JPY AUD CAD MYR TWD KRW), `totalAmount`, startDate, endDate, `activeDays: Weekday[]` (0=Sun), `reservePercentage` 0–100, `isDefault?`, status `active|archived`.
- **Expense**: budgetId, name, type `fixed|estimated`, category, `fixedAmount`, `minimumAmount ≤ expectedAmount ≤ maximumAmount` (per occurrence), frequency `once|daily|weekly|multiple`, schedule (string), `totalOccurrences ≥ 1`, `completedOccurrences`, `actualAmount`, nextDueDate, status `pending|partial|completed|paid`.
- **Transaction**: budgetId, `expenseId | null`, `amount` (positive), category, type `expense|reserve_usage`, description, date.
- **AppSettings**: defaultCurrency (HKD), defaultReservePercentage (10), theme (`system`), preferences `{ numberFormat: standard|compact, showDecimals }`.
- Categories: Food, Transportation, Education, Shopping, Entertainment, Bills, Health, Other.

## Mutation rules (enforced in db.ts)
- **Default budget**: first active budget or `isDefault: true` becomes sole default; archive/delete reassigns default to another active budget.
- `deleteBudgetCascade` deletes its expenses + transactions.
- `deleteExpense` keeps historical transactions, sets their `expenseId = null`.
- `createExpense`/`updateExpense` reject estimated min > expected > max violations.
- `updateExpense` derives status from occurrences unless status passed explicitly (fixed → `paid`, estimated → `completed`).
- `recordActualForExpense` (atomic): adds transaction, `completedOccurrences + 1`, `actualAmount += amount`, updates status.
- `deleteTransaction` linked to an expense reverts occurrence count, actualAmount, status.
- `updateTransaction` adjusts linked expense `actualAmount` by amount difference only (does not re-link expenses or budgets).
- `clearAllData` wipes all four tables.

## Backup (`lib/backup.ts`)
- Payload `{ app: "Dailywise", schemaVersion, exportedAt, data: { budgets, expenses, transactions, settings } }`.
- `validateBackupJson` rejects bad JSON, schemaVersion < 1 or newer than app, missing arrays, malformed budgets, expenses/transactions referencing missing budgets.
- `restoreBackupPayload` = full replace in one transaction.
- `buildTransactionsCsv`: Date, Budget, Currency, Amount (major units), Category, Type, Description.

## Schema change checklist
Bump `SCHEMA_VERSION`, add new `this.version(n).stores(...)` (+ `.upgrade()` for data migration) without deleting old versions, update types, backup validation, tests, this file.

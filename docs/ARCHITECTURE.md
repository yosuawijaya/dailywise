# Architecture

## Layers
```mermaid
flowchart TD
  Pages["src/app/* pages (client components)"] --> Hook["useDailywiseData()"]
  Pages --> Modals["components/* modals"]
  Modals --> DB["lib/db.ts mutations"]
  Pages --> DB
  Hook --> Dexie["Dexie liveQuery (IndexedDB: DailywiseDB v3)"]
  Hook --> Engine["features/calculations/engine.ts (pure)"]
  Engine --> Lib["lib/currency.ts + lib/date.ts"]
  DB --> Dexie
  Settings["settings page"] --> Backup["lib/backup.ts"] --> Dexie
```

## Data flow
1. Mutations (`createBudget`, `createTransfer`, `createMonthlyBudget`, `createCategoryLimit`, `recordActualForExpense`, …) write to Dexie inside `db.transaction("rw", …)` when multiple tables change.
2. `useDailywiseData()` subscribes via `useLiveQuery` to all 8 tables (`budgets`, `expenses`, `transactions`, `transfers`, `categories`, `monthlyBudgets`, `categoryLimits`, `settings`).
3. It memoizes `calculateBudget()` (including `transfersIn`/`transfersOut` and percentage/fixed reserve) → `calculationsById`, plus `aggregateByCurrency()` → `currencyTotals`, and merges default + custom categories.
4. Pages render from that derived state (`calculateMonthlyBudget` and `calculateCategoryLimit` compute period-isolated utilization on `/planning`). No global store library; no backend/server state.

## Calculation rules (`src/features/calculations/engine.ts`)
- **Account Balance**: `initialBudget + totalIncome + transfersIn - transfersOut - actualExpenses` (same-currency only).
- **Transfers**: Affect balance and available funds only; strictly excluded from `totalIncome`, `actualExpenses`, Net Cash Flow, Monthly Budgets, Category Limits, and Financial Statements.
- **Reserve**: `percentage` (`round(max(0, Remaining) * R / 100)`) or `fixed` (`min(max(0, Remaining), reserveFixedAmount)`).
- **Safe Daily Spending**: Uses High scenario (`maximumAmount` of unpaid estimated expenses + unpaid fixed expenses + reserve), floored to whole major currency units across remaining active weekdays.
- **Monthly Budgets & Category Limits**: Scoped to `YYYY-MM` period and currency; historical months remain independent and accessible.

## Rendering & Design System
- **Theme**: Permanent **Premium Dark Mode** (`#0B0C0F` background, `#14161B` surfaces, `#1B1E25` subtle, `#222630` elevated). No Light Mode or Theme Switcher exists. `layout.tsx` sets `colorScheme: "dark"` and `#0B0C0F` background to eliminate white flash.
- **Wallet Cards**: Realistic ISO/IEC 7810 ID-1 (`1.586:1`) physical banking card design (`WalletCard.tsx`, `cardThemes.ts`) with metallic EMV chip, contactless symbol, decorative masked suffix (`•••• •••• •••• 1234`), and anodized/matte finishes.
- **Navigation**: 4 primary tabs (`Wallet` `/`, `Insights` `/insights`, `Planning` `/planning`, `Settings` `/settings`). Full transaction history at `/activity` remains accessible via Wallet.
- **PWA**: `public/sw.js` (`dailywise-shell-v4`) caches app shell routes including `/planning`; manifest at `/manifest.json`.

# Architecture

## Layers
```mermaid
flowchart TD
  Pages["src/app/* pages (client components)"] --> Hook["useDailywiseData()"]
  Pages --> Modals["components/* modals"]
  Modals --> DB["lib/db.ts mutations"]
  Pages --> DB
  Hook --> Dexie["Dexie liveQuery (IndexedDB: DailywiseDB)"]
  Hook --> Engine["features/calculations/engine.ts (pure)"]
  Engine --> Lib["lib/currency.ts + lib/date.ts"]
  DB --> Dexie
  Settings["settings page"] --> Backup["lib/backup.ts"] --> Dexie
```

## Data flow
1. Mutations (`createBudget`, `recordActualForExpense`, `deleteTransaction`, …) write to Dexie inside `db.transaction("rw", …)` when multiple tables change.
2. `useDailywiseData()` subscribes via `useLiveQuery` to budgets, expenses, transactions, settings.
3. It memoizes `calculateBudget()` for every budget → `calculationsById`, plus `aggregateByCurrency()` → `currencyTotals`.
4. Pages render from that state. No global store library; no server state.

## Rendering
- Root `layout.tsx`: Plus Jakarta Sans font (`--font-plus-jakarta`), `<AppProviders>` → `<Suspense>` → `<AppShell>`.
- All pages start with `"use client"` (IndexedDB is browser-only).
- `next.config.ts` enables `cacheComponents` and `partialPrefetching` → anything reading dynamic APIs must sit inside `<Suspense>`. Check `node_modules/next/dist/docs/` before using Next APIs.
- Dynamic route: `budgets/[id]` reads id via `useParams` from `next/navigation`.

## Cross-cutting
- **Theme**: `AppSettings.theme` (`light|dark|system`) → `AppProviders` toggles `.dark` on `<html>`, listens to `prefers-color-scheme`.
- **Toasts**: `useToast()` from `AppProviders`.
- **PWA**: `sw.js` caches app shell routes (`dailywise-shell-v1`); manifest at `/manifest.json`.
- **Navigation**: 4 focused tabs across desktop/tablet/mobile (`Wallet`, `Activity`, `Insights`, `Settings`). Separate `My Budgets` tab removed; wallet detail opens in `WalletDetailModal` from Home (deep `/budgets/[id]` route still preserved).

## Rules for changes
- New financial rule → engine + test, never in a component.
- New persisted field → `domain.ts` type + `db.ts` (bump `SCHEMA_VERSION` with a Dexie `version().upgrade()` if indexes/shape change) + `backup.ts` validation + `DATABASE.md`.
- New UI primitive → `components/ui/`, using design tokens.

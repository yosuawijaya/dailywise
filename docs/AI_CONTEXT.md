# AI Context (read first)

Compact orientation. Verified against code on 2026-12-02.

## Product
Dailywise = local-first personal budgeting PWA. User creates one or more **budgets** (amount, currency, date range, active weekdays, reserve %). Adds **planned expenses** (fixed, or estimated with min/expected/max per occurrence × occurrences). Records **transactions** (actual spend). App shows a **safe daily budget** (worst-case/High scenario) and **flexible daily budget** (Medium scenario).

## Stack (from package.json)
| Concern | Choice |
|---|---|
| Framework | Next.js 16.4.6 App Router, `cacheComponents` + `partialPrefetching` enabled (`next.config.ts`) |
| UI | React 19.3, Tailwind CSS 4.3 (via `@tailwindcss/turbopack` loader), framer-motion, lucide-react, recharts |
| Storage | IndexedDB via Dexie 4 + `dexie-react-hooks` (`useLiveQuery`) |
| Tests | Vitest 5 (node env) + `fake-indexeddb` |
| Utils | `clsx` + `tailwind-merge` (`cn()`), `class-variance-authority` (installed) |
| PWA | `public/manifest.json`, `public/sw.js` (registered in `AppProviders`) |

No backend, API routes, auth, env vars, or server data fetching. Every page is a client component.

## File map
| Path | Role |
|---|---|
| `src/types/domain.ts` | All domain types (Budget, Expense, Transaction, AppSettings, BudgetCalculation, BackupPayload) |
| `src/features/calculations/engine.ts` | Pure calculation engine — single source of financial truth |
| `src/lib/db.ts` | Dexie schema + all CRUD/mutation functions |
| `src/lib/backup.ts` | JSON export/validate/restore, CSV export |
| `src/lib/report.ts` | Monthly report helpers + A4 print renderer |
| `src/lib/statements.ts` | Income Statement + Statement of Financial Position (Balance Sheet) PDF engine |
| `src/lib/cardThemes.ts` | Extensible wallet card themes (presets + future custom artwork hook) |
| `src/components/wallet/*` | `WalletCard` & `WalletStack` (Apple Wallet-style stacked cards) |
| `src/lib/currency.ts` | Currency metadata, minor-unit conversion, `formatMoney` |
| `src/lib/date.ts` | ISO date helpers, active-day counting |
| `src/lib/utils.ts` | `cn()`, `generateId()` |
| `src/hooks/useDailywiseData.ts` | Live data + per-budget calculations for all pages |
| `src/components/providers/AppProviders.tsx` | Theme application, SW registration, toast context (`useToast`) |
| `src/components/navigation/AppShell.tsx` | Top bar (desktop nav), mobile bottom nav, skip link |
| `src/components/ui/*` | Button, Modal, CustomSelect, Loading/Empty/Error states |
| `src/components/{budgets,expenses,transactions,dashboard}/*` | Feature modals + CalculationBreakdown |
| `src/app/page.tsx` | Overview / dashboard |
| `src/app/budgets/page.tsx`, `budgets/[id]/page.tsx` | Budget list; budget detail (expenses, transactions) |
| `src/app/activity/page.tsx` | Transaction list, filters, CSV export |
| `src/app/insights/page.tsx` | Charts (recharts) |
| `src/app/settings/page.tsx` | Defaults, theme, backup/restore, clear data |

## Commands
`npm run dev` · `npm run build` · `npm run lint` · `npm test` · `npx tsc --noEmit`

## Key invariants
- Money is integer minor units; daily allowance floors to whole major units.
- Calculations are derived, never stored.
- Exactly one active budget is `isDefault` (maintained in `db.ts`).
- Currencies never summed together (`aggregateByCurrency`).

## Deeper docs
`ARCHITECTURE.md` · `DATABASE.md` · `DESIGN_SYSTEM.md` · `PROGRESS.md` · skills in `.agents/skills/`.

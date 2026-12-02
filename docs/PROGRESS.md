# Progress Log

Update after every significant task. Newest entries first. Keep it short.

## Current status (2026-12-02)
Functional MVP implemented, **mostly uncommitted** (git has only the create-next-app initial commit; all Dailywise code is untracked/modified working tree).

### Implemented
- Multi-budget CRUD: create, edit, archive/restore, delete (cascade), default budget.
- Planned expenses: fixed + estimated (min/expected/max), multi-occurrence, record actual, status tracking.
- Transactions: add/edit/delete, `expense` vs `reserve_usage`, linked/unlinked to expenses.
- Calculation engine: Low/Medium/High scenarios, reserve, active-weekday day counting, safe/flexible daily budget, per-currency aggregation; `CalculationBreakdown` UI.
- Pages: Overview, Budgets, Budget detail, Activity (filters, CSV), Insights (recharts), Settings (defaults, theme, JSON backup/restore, clear data).
- PWA manifest + service worker; light/dark/system theme; toasts.
- Tests: 15 Vitest cases (7 engine, 3 db/backup, 2 monthly report, 2 accounting statements, 1 isolated demo data).

### Verification snapshot (2026-12-02, Intel Mac, Node 24.13.1 x64)
- `rm -rf node_modules && npm ci`: pass (436 packages for x64).
- `npx tsc --noEmit`: pass. `npm run lint`: pass. `npm test`: **9/9 passed**. `npm run build`: pass.

## Decisions
- Local-first only (IndexedDB/Dexie); no backend/auth.
- Integer minor units for all money; daily allowance floored to whole major units.
- Safe daily budget = High scenario; flexible = Medium.
- Reserve applies only to positive remaining balance.
- Calculations derived at read time, never persisted.
- Deleting an expense keeps its transactions (unlinked).
- Currencies never combined; totals grouped per currency.

## Known issues / tech debt
- `updateTransaction` doesn't handle changing `expenseId`/`budgetId` of a linked transaction (only amount delta).
- `class-variance-authority` installed but unused.
- `README.md` is still create-next-app boilerplate; package name `tracker-money`.
- PRD referenced by tests (sections 6.5, 6.7, 6.8, 7.8) is not in the repo.
- No component/E2E tests.

## Next steps
1. Commit the current working tree as a baseline.
2. Address remaining known issues above as separate, small changes.
3. Future: package for iOS / Xcode (App Store) via Capacitor once web MVP is finalized.

## Log
- 2026-12-02 — Pre-deployment final audit & polish (`antislop`, `antislop-ui`, `antislop-layoutmobile`, `antislop-code`): added Income type & income categories to `/activity` filters + green `Income` badge, fixed `/insights` utilization denominator to include `totalIncome` (`initialBudget + totalIncome`) and mobile table `whitespace-nowrap`, updated empty-state link to `/`, removed last em-dashes in `statements.ts` & `demoData.ts`, raised all remaining sub-44px controls to `min-h-[44px]`. Verified live across 360px/375px/390px/768px/1280px with 0 console errors and 0 horizontal overflow.
- 2026-12-02 — Mobile/tablet responsive pass (`antislop-layoutmobile`): collapsed rigid 3-col/7-col/2-col grids on narrow screens (`budgets/[id]`, `budgets`, `WalletDetailModal`, `BudgetFormModal`, `ExpenseFormModal`, `settings`), raised filter pills to 44px tap targets, added `env(safe-area-inset-bottom)` to bottom-sheet modals, compacted mobile header height (`h-14`), and improved transaction row wrapping on 360px viewports.
- 2026-12-02 — Added isolated, reversible Presentation Demo Data (`src/lib/demoData.ts`, `demoData.test.ts`): 2 realistic multi-currency wallets (USD Personal Wallet + JPY Tokyo Study Trip) with multi-year income, expenses, planned bills, and reserve usage. Triggerable via `/?demo=1`, EmptyState, or Settings (Load / Reset / Remove), with a clear Demo banner; never overwrites or deletes real user data.
- 2026-12-02 — Placed full-width `+ Add Expense` & `+ Add Income` action bar cleanly under the Wallet card (card photo unobstructed); built accounting-grade **Income Statement** & **Statement of Financial Position (Balance Sheet)** PDF generator (`src/lib/statements.ts`, `statements.test.ts` verifying `Assets = Liabilities + Net Worth`) with Yearly / Monthly / All-Time periods inside `MonthlyReportModal`.
- 2026-12-02 — Unified into One Lifetime Personal Wallet: removed separate `My Budgets` nav tab (4 clean tabs: Wallet, Activity, Insights, Settings); added `"income"` transaction type & income categories (`engine.ts` adds `totalIncome` into balance & daily allowance with new hand-verified unit test); built `WalletDetailModal` (tap wallet card → large Apple Wallet modal with Add Expense, Add Income, Current Balance / +Total Income / $Total Expenses, lifetime date-range filter, category summary, chronological income+expense history, and collapsible Planned Expenses + Scenarios/Reserve tools).
- 2026-12-02 — Refined Apple Wallet experience ("Less is more"): renamed Overview tab to Wallet; downloaded & optimized 6 CC-licensed local card photos (`public/cards/*.jpg`) precached in `sw.js` v3; simplified Home (`src/app/page.tsx`) to centered WalletStack + collapsible spending chart; restructured Budget Detail (`src/app/budgets/[id]/page.tsx`) to prioritize Add Expense, opened card + 3-metric bar, full Expense list, and collapsible Planned Expenses & Scenarios/Reserve sections.
- 2026-12-02 — Implemented Apple Wallet-inspired Home & Budget Detail experience: extensible card theme system (`src/lib/cardThemes.ts`, optional `Budget.cardTheme` with future `backgroundImage` hook), `WalletCard` & `WalletStack` (vertically stacked interactive cards with spring transitions), card color picker in `BudgetFormModal`, Wallet-style Home (`src/app/page.tsx`) & Budget Detail (`src/app/budgets/[id]/page.tsx`). All existing features, calculations, and transactions preserved.
- 2026-12-02 — Upgraded offline Service Worker (`public/sw.js` v2): cache-first for immutable `/_next/static/*` & icons, RSC payload caching, and `/budgets/offline-shell` precache so brand-new `/budgets/[id]` routes work 100% offline.
- 2026-12-02 — Removed dark mode (light-only), added Home spending chart (`OverviewSpendingChart`, Daily + By Category toggle), and added Monthly PDF Report export (`src/lib/report.ts`, `MonthlyReportModal.tsx`, triggers on Overview & Settings, 2 new unit tests). Fixed mobile/tablet navbar responsiveness and backdrop opacity.
- 2026-12-02 — Antislop & UI polish pass: fixed WCAG AA contrast (`--text-muted`), Tailwind v4 `.dark` variant (`@custom-variant dark`), duplicate `+ New Budget` CTAs on desktop Overview/My Budgets, 44px tap targets, heading levels (`EmptyState`/`ErrorState` `h2`), modal focus restore, mobile active-nav bar indicator, budget card elevation hierarchy, raw hex → CSS tokens, `isOverBudget` type, pluralization bug, and em-dash/comment cleanup. All checks + build pass.
- 2026-12-02 — Added AI workflow docs (`AGENTS.md`, `docs/*`, `.agents/skills/*`, `.antigravityignore`, `scripts/make-migration-zip.sh`). No app code changed.

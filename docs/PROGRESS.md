# Progress Log

Update after every significant task. Newest entries first. Keep it short.

## Current status (2026-12-03)
PRD v2.0 **Phase 1 (Core Wallet Foundation)** + **Phase 2 (Budget & Planning)** + **Premium Dark Mode (Dark Mode Only) Redesign** implemented and verified (automated tests + live interactive browser QA + responsive checks). All changes remain uncommitted in the local working tree for review.

### Implemented (Phase 2 & Dark Mode Redesign)
- **Database Schema v3 (`src/lib/db.ts`, `src/lib/backup.ts`):** Backward-compatible Dexie `v1 → v2 → v3` migration adding `monthlyBudgets` (`id, period, currency, budgetId, updatedAt`) and `categoryLimits` (`id, period, currency, category, updatedAt`), plus `Budget.reserveMethod` (`"percentage" | "fixed"`), `Budget.reserveFixedAmount`, and expanded `ExpenseFrequency` (`monthly`, `quarterly`, `yearly`). Backup/restore remains compatible with v1, v2, and v3 JSON formats.
- **Calculation Engine (`src/features/calculations/engine.ts`):** Added percentage-based & fixed-amount reserve calculation (capped safely on insufficient balance), `calculateMonthlyBudget` (period & currency isolated, excluding income/transfers, supporting historical months), and `calculateCategoryLimit` (`safe`, `warning`, `exceeded` thresholds).
- **Planning Hub (`src/app/planning/page.tsx`, `MonthlyBudgetModal.tsx`, `CategoryLimitModal.tsx`):** Clean 4-tab layout (`Overview`, `Budgets & Limits`, `Planned Expenses`, `Reserve & Scenarios`) with month switcher (`Prev/Next` + historical months list), Monthly Budget CRUD, Category Limits CRUD, Upcoming Payments, Fixed & Estimated Expenses, and inline Percentage/Fixed Reserve switcher.
- **Premium Dark Mode (Dark Mode Only) & Physical Bank Cards:** Refactored all CSS design tokens (`#0B0C0F` bg, `#14161B` surface, `#1B1E25` subtle, `#222630` elevated, `#252933`/`#353B48` borders), `layout.tsx`, `manifest.json`, `AppProviders.tsx`, buttons, modals, nav chrome, and Recharts tooltips; redesigned `WalletCard.tsx` & `cardThemes.ts` into realistic `1.586:1` physical banking cards (metallic EMV chip, contactless wave, decorative masked digits, brushed/matte finishes). Light Mode and Theme Switcher completely removed.
- **Tests:** 23 Vitest cases across 5 test files (11 engine, 7 db/migration/backup/transfer/category/phase2, 2 monthly report, 2 accounting statements, 1 demo data).

### Verification snapshot (2026-12-03, Intel Mac, Node 24.13.1 x64)
- `npx tsc --noEmit`: pass (0 errors).
- `npm run lint`: pass (0 warnings/errors).
- `npm test`: **23/23 passed** (5/5 test files).
- `npm run build`: pass (`/`, `/activity`, `/budgets`, `/budgets/[id]`, `/insights`, `/planning`, `/settings`).
- Live browser QA (Antigravity built-in browser at `http://localhost:3000/?demo=1`): all Phase 2 & Dark Mode interactive scenarios passed, 0 console errors, 0 horizontal overflow on 375x812, 768x1024, 1280x800.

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
- 2026-12-03 — UI/UX Phase 3 (Accessibility & Responsive Polish): raised `--text-muted` (`#8E96A6`) & `--text-secondary` (`#AEB6C4`) for WCAG AA contrast on elevated dark surfaces, added keyboard focus trap + auto-focus + `Escape` focus restore in `Modal.tsx`, added `ArrowLeft`/`ArrowRight` roving tabIndex on `Insights` & `Planning` tablists, and raised all sub-44px controls on `Planning` and `Settings` to strict `44x44px` tap targets. Verified across Desktop (`1280x800`), Tablet (`768x1024`), and Mobile (`375x812`) with 23/23 tests passing and 0 console errors.
- 2026-12-03 — UI/UX Phase 2 (Typography Refinement): added standardized `.page-title`, `.section-title`, `.eyebrow-label`, and `.metric-value` (`tabular-nums`, `"tnum" 1, "cv01" 1`, optical tracking) in `globals.css` and applied consistently across Wallet, Insights, Planning, Settings, Activity, Budgets, and `WalletDetailModal`. Verified on Desktop (`1280x800`) and Mobile (`375x812`) with 23/23 tests passing and 0 console errors.
- 2026-12-03 — UI/UX Phase 1 (Layout & Spacing Consistency): standardized page widths (`920px` workspace on Insights/Planning/Activity/Budgets, `780px` on Settings, `540px` on Wallet), unified `space-y-6` vertical rhythm, and replaced nested inner boxes/cards-in-cards on `/planning` and `/settings` with single-surface `.surface-card` sections using `divide-y` dividers. Verified on Desktop (`1280x800`) and Mobile (`375x812`) with 23/23 tests passing and 0 console errors.
- 2026-12-03 — Continuous Product Excellence pass: upgraded `Insights` (`Period Cash Flow` strip excluding transfers, period filter tabs, horizontal category bar chart so zero labels skip, multi-year date labels, accurate transfer-aware utilization denominator, PDF Statements trigger); added Account Archive & Delete in `WalletDetailModal` + Archived Accounts Restore/Delete in `Settings`; enriched isolated `demoData.ts` + `demoData.test.ts` with Phase 1 & 2 records (`Savings Reserve` fixed reserve, same-currency transfer, Dec + Nov monthly budgets, category limits, full 6-table cleanup); synced `docs/DESIGN_SYSTEM.md` with permanent Premium Dark Mode & physical bank card specs.
- 2026-12-03 — Implemented PRD v2.0 Phase 2 (Budget & Planning: Dexie v3 `monthlyBudgets` & `categoryLimits`, percentage/fixed reserve system, expanded expense frequencies, 4-tab Planning hub) and complete Premium Dark Mode (Dark Mode Only) redesign across tokens, layout, PWA manifest, modals, and charts. Verified with 23/23 Vitest tests, `tsc`, `eslint`, `next build`, and full interactive browser QA (0 console errors across 375/768/1280px).
- 2026-12-03 — Implemented PRD v2.0 Phase 1 (Core Wallet Foundation) + Navigation update (`Wallet`, `Insights`, `Planning`, `Settings`): Dexie v1→v2 backward-compatible migration (`transfers`, `categories`, `accountType`, `notes`), same-currency transfers excluded from income/expense math, `TransferModal`, functional `/planning` page, Custom Category CRUD in Settings, `CalculationBreakdown` updated with income/transfer lines, `sw.js` v4. Verified with 19/19 Vitest tests, `tsc`, `eslint`, `next build`, and full interactive browser QA (0 console errors across 375/768/1280px).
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

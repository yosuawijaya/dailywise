# Dailywise — Product Requirements Document (PRD v2.0)

**Product:** Dailywise | **Version:** 2.0 | **Direction:** All-in-One Personal Finance | **Vision:** *Your Money. One Place.*
**Platform:** Responsive Web App + Offline PWA (Next.js, React, TypeScript, Tailwind CSS, Framer Motion, Lucide, Dexie/IndexedDB, Recharts, Vitest).

## Core Principles
1. Complete but Simple (minimal, Apple Wallet-inspired, no dashboard bloat).
2. One Unified Financial Experience (Wallet is the hub; 4 nav tabs: **Wallet**, **Insights**, **Planning**, **Settings**).
3. Accuracy First (integer minor units, no float errors, no currency mixing, no double-counting).
4. Lifetime Financial Records (never auto-delete history across months/years).
5. Practical Automation (reviewable by user) & Privacy / Local-First Ownership (no mandatory auth; versioned backups).

## Modules & Phased Roadmap

### Phase 1 — Core Wallet Foundation
- **Wallet & Accounts:** Wallet cards (configurable artwork), multiple accounts (Cash, Bank, E-wallet, Savings, Custom) with create/edit/archive and account-specific history.
- **Income & Expenses:** Amount, title, category, account, date, description, optional notes. Expanded default categories + user custom categories.
- **Transfers:** Transfer between owned accounts (source → destination, amount, date, notes); excluded from consolidated income/expense net cash flow (`Opening + Income - Expenses + Transfers In - Transfers Out`).
- **Transactions:** Full CRUD, search, filter (category, account, type, custom date range), chronological lifetime history.
- **Backup/Restore:** Versioned schema migrations + validated JSON backup/restore + CSV export.

### Phase 2 — Budget Management (`Planning` tab)
- Monthly budgets & historical periods.
- Category spending limits with threshold alerts.
- Fixed expenses (schedules, recurrence, mark completed).
- Estimated expenses (min/expected/max) → Low / Expected / High scenarios.
- Emergency reserve (percentage or fixed amount, no double-counting).
- Safe Daily Spending with exposed assumptions.

### Phase 3 — Savings & Financial Goals (`Planning` tab)
- Multiple savings goals (name, target, saved, target date, status).
- Contributions linked to source account (no double-counting) + progress & ETA.
- Dedicated Emergency Fund tracker (target, contributions, withdrawals).

### Phase 4 — Financial Insights & Calendar (`Insights` tab)
- Financial overview (income, expenses, net cash flow, balances, savings progress).
- Spending & income analytics (daily/weekly/monthly/yearly trends, top categories).
- Period comparisons (MoM, YoY, custom range) + data-backed observations.
- Financial Calendar (monthly/weekly/daily views, click date to view/add events).
- Monthly, Yearly, Custom reports + PDF & CSV export (including Income Statement & Statement of Financial Position).

### Phase 5 — Bills & Automation (`Planning` tab)
- Recurring payment rules & duplicate-safe occurrence generation.
- Subscription tracker (active/cancelled, billing frequency, next payment date).
- Payment reminders (in-app fallback + browser notifications).
- Quick entry (remember recent categories/accounts).
- Receipt scanner (external OCR/AI dependency — must clearly indicate online requirement & require user confirmation).

### Phase 6 — Smart Financial Tools
- Future balance forecast (confirmed vs assumed clearly separated).
- Smart categorization suggestions based on user history.
- What-if simulations (read-only, never mutates real records).

### Phase 7 — Production Readiness
- Accessibility (WCAG AA, keyboard, screen reader, reduced motion), performance, offline verification, migration/backup tests, Playwright E2E regression tests.

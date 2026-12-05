# Dailywise — Incremental Product Development Roadmap

Controlled, one-stage-at-a-time roadmap for transforming Dailywise into a polished, Gen Z-oriented personal finance PWA while preserving all IndexedDB/Dexie user data, financial math, and offline capabilities.

## Official 9-Stage Sequence

| Stage | Focus | Status |
|---|---|---|
| **Stage 1** | Design System & Visual Identity | **Completed (Passed)** |
| **Stage 2** | Wallet Experience | **Completed (Passed)** |
| **Stage 3** | Transaction Experience | **Completed (Passed)** |
| **Stage 4** | Insights & Analytics | **Completed (Passed)** |
| **Stage 5** | Planning & Savings | **Completed (Passed)** |
| **Stage 6** | Personalization | **Completed (Passed)** |
| **Stage 7** | Smart Features | **Completed (Passed)** |
| **Stage 8** | Monthly Recap & Financial Wrapped | **Completed (Passed)** |
| **Stage 9** | Final Polish, Performance & Quality Assurance | **Completed (Passed)** |

---

## Stage 1 — Design System & Visual Identity

- **Objectives:** Establish a single, cohesive Gen Z dark-only visual identity (`#161618` deep charcoal, `#C0EF00` Bitter Lime, `#935FF0` Lavender Indigo, `#FFFFFF` soft white, `#BCBCBC` secondary text, `Space Grotesk` + `Plus Jakarta Sans`, new Dailywise monogram PNG logo) and standardize all shared CSS tokens, UI primitives, and responsive shell ergonomics across iPhone, iPad, and desktop.
- **Scope (Strictly Stage 1):**
  - CSS design tokens (color, brand hero gradients, radius scale, elevation, iOS input ergonomics) in `src/app/globals.css`, `src/app/layout.tsx`, and `public/manifest.json`.
  - Shared UI primitives: `Button.tsx`, `Modal.tsx`, `Select.tsx`, `States.tsx`, and new `Badge.tsx`.
  - Brand logo assets (`dailywise-logo.png`, `icon-512.png`, `icon-192.png`) wired into `AppShell.tsx` and PWA manifest.
  - Adaptive 3-state navigation shell (`AppShell.tsx`) for iPhone, iPad Portrait/Landscape, and Desktop.
  - Authoritative documentation in `docs/DESIGN_SYSTEM.md`, `docs/ROADMAP.md`, and `docs/PROGRESS.md`.
- **Out of Scope (Deferred to Stages 2–9):**
  - New Wallet features/interactions (Stage 2), transaction workflows/filters (Stage 3), new analytics widgets (Stage 4), new planning/savings features (Stage 5), user themes/avatars (Stage 6), smart predictions/alerts (Stage 7), monthly wrapped recap (Stage 8), and Lighthouse/bundle perf tuning (Stage 9).
- **Acceptance Criteria:**
  1. All core tokens (`#161618`, `#C0EF00`, `#935FF0`, `#FFFFFF`, `#BCBCBC`, radius & brand surface tokens) live in `globals.css`.
  2. All shared primitives (`Button`, `Modal`, `Select`, `States`, `Badge`) follow the unified system with `min-h-[44px]` touch targets and keyboard/focus accessibility.
  3. New Dailywise logo PNGs are active in the sidebar, favicon, and PWA manifest.
  4. `npx tsc --noEmit`, `npm run lint`, `npm test` (25/25), and `npm run build` pass with 0 errors.
  5. Live browser QA confirms consistent visual identity, 0 console errors, and 0 horizontal overflow on Desktop (`1440×900`), iPad (`768×1024`), and iPhone (`375×812`).

---

## Stage 2 — Wallet Experience

- **Objectives:** Deliver a cohesive, interactive multi-account Wallet experience across iPhone, iPad, and Desktop — upgrading account switching, live card creation preview, account detail presentation, and card carousel ergonomics while preserving all Stage 1 tokens and financial calculations.
- **Scope (Strictly Stage 2):**
  - `src/app/page.tsx`: Quick one-tap Account Switcher pill strip (`role="tablist"`), interactive mobile/iPad-landscape carousel indicator dots, token-driven `--brand-violet-gradient` & `--brand-glass-shine` on the 2×2 metric block, and flush unclipped Bitter Lime active card ring.
  - `src/components/budgets/BudgetFormModal.tsx`: Live interactive mini card preview updating in real time with name, currency, initial balance, account type, and finish; hero `Space Grotesk` initial balance input; Bitter Lime `rounded-full` weekday/reserve pills (`min-h-[44px]`).
  - `src/components/wallet/WalletDetailModal.tsx`: Lavender Indigo (`--brand-violet-gradient`) 3-metric lifetime highlight strip, Bitter Lime `rounded-full` date-range filter pills, and rounded-full PDF button.
- **Acceptance Criteria:**
  1. One-tap Account Switcher strip & card tap both switch Hero, 2×2 metrics, Recent Transactions, and Category grid immediately.
  2. Opening `Add Card` (`BudgetFormModal`) displays a live interactive card preview and all `44px` Bitter Lime pills cleanly.
  3. Opening `Details` (`WalletDetailModal`) displays the Lavender Indigo lifetime strip and Bitter Lime period pills cleanly.
  4. `npx tsc --noEmit`, `npm run lint`, `npm test` (25/25), and `npm run build` pass with 0 errors.
  5. Live browser QA passes on Desktop (`1440×900`), iPad Portrait (`768×1024`), and iPhone (`375×812`) with 0 console errors and 0 horizontal overflow.

---

## Product Backlog (Future Ideas — Not Implemented Yet)

| Idea | Value | Assigned Stage |
|---|---|---|
| Per-account custom icon/emoji badge & quick card reorder | Makes multi-account Wallet feel personal and scannable | Stage 2 / Stage 6 |
| Quick-entry amount presets & swipe-to-edit/delete on mobile transactions | Speeds up daily logging on iPhone/iPad | Stage 3 |
| Interactive category drill-down from Insights tiles to filtered Activity | Connects analytics directly to underlying transactions | Stage 4 |
| Auto-suggested daily spending adjustments & recurring bill reminders | Proactive guidance without clutter | Stage 7 |
| Shareable dark-mode "Monthly Wrapped" summary card (PNG export) | Engaging Gen Z monthly reflection | Stage 8 |

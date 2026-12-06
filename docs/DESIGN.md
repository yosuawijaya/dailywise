# Dailywise — Design Standards (`docs/DESIGN.md`)

> Authoritative visual identity, mobile-first layout rules, component standards, and motion guidelines for Dailywise (Modern Gen Z Dark-Only Fintech PWA).

## 1. Visual Identity & Color System
Source of truth: `src/app/globals.css`. Permanent dark-only experience — no light mode or theme switcher.

| Role | Token | Hex / Value | Usage |
|---|---|---|---|
| Canvas | `--bg` | `#161618` | App background, PWA themeColor, iOS status bar |
| Primary Surface | `--surface` | `#1E1E22` | Cards, bottom-sheet modals, filter panels |
| Inset Surface | `--surface-subtle` | `#26262C` | Inputs, secondary buttons, quiet chips |
| Elevated Surface | `--surface-elevated` | `#2F2F37` | Dropdowns, chart tooltips, active menus |
| High-Contrast Hero | `--surface-white` | `#FFFFFF` | Safe to Spend Today Hero card (dark `#161618` ink) |
| Primary Accent | `--lime` | `#C0EF00` | Primary CTAs, active tabs, `+` FAB, active card ring |
| Brand Accent | `--accent` | `#935FF0` | Signature 2×2 metric block, Planning hero, Expense bars |
| Primary Text | `--text-primary` | `#FFFFFF` | Headings, primary figures, transaction titles |
| Secondary Text | `--text-secondary` | `#BCBCBC` | Labels, metadata, captions (WCAG AA compliant) |
| Positive / Negative | `--success` / `--danger` | `#4ADE80` / `#FB7185` | Income amounts, warnings, destructive actions |

## 2. Typography & Hierarchy
- **Display & Financial Figures:** `Space Grotesk` (`--font-display`, `.metric-value` with `tabular-nums`, `"tnum" 1, "cv01" 1`).
- **Body & UI:** `Plus Jakarta Sans` (`--font-plus-jakarta`).
- **No Visual Main Page Titles:** Every top-level route keeps an `sr-only` `<h1>` for screen readers; visual hierarchy comes from hero cards, numbers, and `.section-title`.

## 3. Mobile-First Layout Architecture (`390–440px` Primary Target)
- **Navigation (`AppShell.tsx`):**
  - **Mobile (`< 768px`):** Fixed bottom dock (`70px` + `env(safe-area-inset-bottom)`) with Bitter Lime active indicator pill + centered `48×48px` Bitter Lime `+` FAB.
  - **iPad (`768px–1279px`):** `92px` labeled Left Icon Rail with Dailywise monogram PNG logo.
  - **Desktop (`1280px+`):** `232px` Left Sidebar Rail with full labels and `+ Quick Add` CTA.
- **Wallet (`src/app/page.tsx`):**
  - Zero redundant top account selectors — clean top-right Balance Visibility (`Eye`) and `Details` controls only.
  - Priority order: (1) High-contrast White `Safe to Spend Today` Hero + Quick Actions (`Add Expense`, `Income`, `Transfer`), (2) Glossy Lavender Indigo 2×2 financial overview (`Income`, `Net Balance`, `Expense`, `Reserve`), (3) Unobstructed Account Cards (`w-full` when 1 card, horizontal snap carousel with Bitter Lime indicator dots when 2+ cards on mobile, 2-col grid on iPad Portrait/Desktop), (4) Recent Transactions, (5) Top Categories.
- **Activity (`src/app/activity/page.tsx`):** Full-width mobile Type pills (`All`/`Expenses`/`Income`), collapsible mobile Filters panel so date-grouped transactions appear immediately above the fold, and instant Undo toast on delete.
- **Insights (`src/app/insights/page.tsx`):** 2×2 mobile period pills, Financial Observations strip, capsule-pill Income vs Expenses chart, clickable Category drill-down tiles, and 3-slide Monthly Wrapped PNG export.
- **Touch & iOS Safari Rules:** Minimum `44×44px` tap targets everywhere, `16px` input font size below `768px` (prevents iOS auto-zoom), `-webkit-tap-highlight-color: transparent`, and full safe-area insets.

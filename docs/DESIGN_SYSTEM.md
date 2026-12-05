# Design System

Source of truth: `src/app/globals.css` (tokens) + `src/components/ui/*` (primitives) + `src/components/wallet/WalletCard.tsx` (physical bank cards).
**Theme Policy:** Permanent **Gen Z Dark-Only Lifestyle Fintech**. Deep charcoal canvas with expressive lavender, electric blue, fresh mint, and restrained electric lime accents. Light Mode and Theme Switchers do not exist.

## Tokens (`:root` in `globals.css`)
| Token | Value | Use |
|---|---|---|
| `--bg` | `#0C0D11` | Deep charcoal main canvas (`html`, `body`, `themeColor`) |
| `--surface` | `#15171F` | Primary card & modal surfaces |
| `--surface-subtle` | `#1D202B` | Inset rows, secondary fills, quiet containers |
| `--surface-elevated` | `#252938` | Active segmented tabs, dropdown menus, chart tooltips |
| `--text-primary` / `--text-secondary` / `--text-muted` | `#F5F6FA` / `#B4BBCB` / `#8A93A6` | WCAG AA readable text hierarchy |
| `--border` / `--border-strong` | `#262A36` / `#383E4F` | Subtle dividers / interactive input & button borders |
| `--accent` / `--accent-text` / `--accent-soft` | `#A78BFA` / `#C4B5FD` / `rgba(167,139,250,0.16)` | Soft Lavender primary accent & interactive focus |
| `--blue` / `--blue-text` / `--blue-soft` | `#60A5FA` / `#93C5FD` / `rgba(96,165,250,0.15)` | Electric Blue charts & category bars |
| `--lime` / `--lime-text` / `--lime-soft` | `#BEF264` / `#D9F99D` / `rgba(190,242,100,0.14)` | Restrained Electric Lime for safe-daily highlights |
| `--success*` / `--warning*` / `--danger*` | Fresh Mint (`#34D399`) / Warm Apricot (`#FBBF24`) / Soft Coral (`#FB7185`) | Semantic statuses (always paired with text/icon) |
| `--glass-bg` / `--glass-border` | `rgba(12,13,17,0.92)` / `rgba(255,255,255,0.08)` | Reserved strictly for top nav & mobile bottom nav |

## Visual Discipline & Page Titles
- **No visual main page titles:** Top-level routes (`Wallet`, `Insights`, `Planning`, `Settings`, `Activity`, `Budgets`) keep an `sr-only` `<h1>` for screen readers with zero visible page titles in content or header. Visual hierarchy comes from cards, hero metrics, and section headings.
- **Tasteful expressiveness:** No chaotic neon glow or heavy glassmorphism. Depth comes from charcoal-graphite surface steps (`#0C0D11` → `#15171F` → `#1D202B` → `#252938`), crisp `1px` borders, and semantic color accents.
- **No startup flash:** `layout.tsx` sets `colorScheme: "dark"`, `themeColor: "#0C0D11"`, and `bg-[#0C0D11]` on `<html>` and `<body>`.

## Expressive Physical Bank Cards (`WalletCard.tsx`, `cardThemes.ts`)
- **Proportions:** ISO/IEC 7810 ID-1 bank card ratio (`aspect-[1.586/1]`), responsive across mobile (`328×207px` at 375px) and desktop (`540×340px`).
- **Lifestyle Colorways:** 6 expressive finishes (`Midnight Lavender`, `Electric Indigo`, `Mint Noir`, `Cyber Slate`, `Warm Sand`, `Velvet Berry`) with brushed metallic sheen, `inset` top specular rim highlight, and lime daily-allowance pill.
- **Details:** Metallic silver/gold EMV chip SVG, subtle contactless wave symbol, deterministic decorative masked suffix (`•••• •••• •••• 1234` — never real PAN/CVV/expiry), non-affiliated geometric dual-ring emblem, and slim utilization bar.

## Typography, Sizing & Primitives
- **Font:** Plus Jakarta Sans (`400/500/600/700`); `.tabular-nums` mandatory on all financial figures.
- **Tap Targets:** Minimum `44px` (`min-h-[44px]`) on all interactive controls; `input[type="date"]` and `input[type="month"]` enforce `color-scheme: dark` and `min-width: 0; max-width: 100%` for iOS Safari.
- **Primitives:** `Button` (`primary` white-on-dark, `secondary`, `ghost`, `accent`, `danger`), `Modal` (`bg-black/72` backdrop, bottom-sheet on mobile, centered dialog on `sm+`), `CustomSelect`, `EmptyState` / `LoadingState` / `ErrorState`.
- **Accessibility:** Visible `2px` `--accent-text` `:focus-visible` ring, skip-to-content link, `prefers-reduced-motion` support, and status text alongside color indicators.

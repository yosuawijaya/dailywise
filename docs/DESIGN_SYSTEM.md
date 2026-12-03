# Design System

Source of truth: `src/app/globals.css` (tokens) + `src/components/ui/*` (primitives) + `src/components/wallet/WalletCard.tsx` (physical bank cards).
**Theme Policy:** Permanent **Premium Dark Mode Only** (Apple Wallet & modern iOS inspired). Light Mode and Theme Switchers do not exist.

## Tokens (`:root` in `globals.css`)
| Token | Value | Use |
|---|---|---|
| `--bg` | `#0B0C0F` | Deep charcoal/near-black main canvas (`html`, `body`, `themeColor`) |
| `--surface` | `#14161B` | Primary card & modal surfaces |
| `--surface-subtle` | `#1B1E25` | Inset rows, secondary fills, quiet containers |
| `--surface-elevated` | `#222630` | Active segmented tabs, dropdown menus, chart tooltips |
| `--text-primary` / `--text-secondary` / `--text-muted` | `#F3F5F8` / `#A4ACBA` / `#7F8796` | WCAG AA readable text hierarchy |
| `--border` / `--border-strong` | `#252933` / `#353B48` | Subtle dividers / interactive input & button borders |
| `--accent` / `--accent-text` / `--accent-soft` | `#6E9BE8` / `#8CB4F5` / `rgba(110,155,232,0.14)` | Restrained financial blue |
| `--success*` / `--warning*` / `--danger*` | Muted emerald / amber / coral | Status semantics (always paired with text/icon) |
| `--glass-bg` / `--glass-border` | `rgba(11,12,15,0.94)` / `rgba(255,255,255,0.08)` | Reserved strictly for top nav & mobile bottom nav |

## Visual Discipline
- **No neon, no colored glow, no heavy glassmorphism, no decorative clutter.** Depth comes from subtle dark tonal separation (`#0B0C0F` → `#14161B` → `#1B1E25` → `#222630`) and crisp `1px` borders.
- **No startup flash:** `layout.tsx` sets `colorScheme: "dark"`, `themeColor: "#0B0C0F"`, and `bg-[#0B0C0F]` on `<html>` and `<body>`.

## Realistic Physical Bank Cards (`WalletCard.tsx`, `cardThemes.ts`)
- **Proportions:** ISO/IEC 7810 ID-1 bank card ratio (`aspect-[1.586/1]`), responsive across mobile (`328×207px` at 375px) and desktop (`540×340px`).
- **Physical Finishes:** 6 distinct anodized/matte finishes (`Matte Obsidian`, `Brushed Sapphire`, `Private Emerald`, `Anodized Slate`, `Titanium Bronze`, `Deep Bordeaux`) with diagonal brushed sheen and `inset` top specular rim highlight.
- **Details:** Metallic silver/gold EMV chip SVG, subtle contactless wave symbol, deterministic decorative masked suffix (`•••• •••• •••• 1234` — never real PAN/CVV/expiry), non-affiliated geometric dual-ring emblem, and slim utilization bar.

## Typography, Sizing & Primitives
- **Font:** Plus Jakarta Sans (`400/500/600/700`); `.tabular-nums` mandatory on all financial figures.
- **Tap Targets:** Minimum `44px` (`min-h-[44px]`) on all interactive controls; `input[type="date"]` and `input[type="month"]` enforce `color-scheme: dark` and `min-width: 0; max-width: 100%` for iOS Safari.
- **Primitives:** `Button` (`primary` white-on-dark, `secondary`, `ghost`, `accent`, `danger`), `Modal` (`bg-black/72` backdrop, bottom-sheet on mobile, centered dialog on `sm+`), `CustomSelect`, `EmptyState` / `LoadingState` / `ErrorState`.
- **Accessibility:** Visible `2px` `--accent-text` `:focus-visible` ring, skip-to-content link, `prefers-reduced-motion` support, and status text alongside color indicators.

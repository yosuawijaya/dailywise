# Design System — Dailywise (Stage 1: Design System & Visual Identity)

Source of truth: `src/app/globals.css` (tokens) + `src/components/ui/*` (`Button`, `Modal`, `Select`, `States`, `Badge`) + `src/components/navigation/AppShell.tsx` + `src/lib/cardThemes.ts` + `src/lib/categoryIcons.tsx`.
**Theme Policy:** Permanent **Modern Gen Z Dark-Only Fintech**. Deep matte charcoal canvas (`#161618`), Bitter Lime (`#C0EF00`) primary actions, Lavender Indigo (`#935FF0`) brand surfaces, high-contrast soft white (`#FFFFFF`), and neutral `#BCBCBC` secondary text. Light Mode and Theme Switchers do not exist.

## 1. Color Tokens (`:root` in `src/app/globals.css`)
| Token | Value | Purpose |
|---|---|---|
| `--bg` | `#161618` | Deep charcoal main canvas (`html`, `body`, `themeColor`, PWA manifest) |
| `--surface` | `#1E1E22` | Primary cards, modal sheets, panels |
| `--surface-subtle` | `#26262C` | Inset rows, secondary buttons, input backgrounds |
| `--surface-elevated` | `#2F2F37` | Dropdown menus, chart tooltips, elevated highlights |
| `--surface-white` | `#FFFFFF` | High-contrast hero highlight card (Safe to Spend Today) |
| `--text-primary` / `--text-secondary` / `--text-muted` | `#FFFFFF` / `#BCBCBC` / `#8E8E96` | WCAG AA readable hierarchy on dark surfaces |
| `--border` / `--border-strong` | `#2C2C34` / `#3E3E48` | Crisp hairline dividers / interactive control borders |
| `--lime` / `--lime-text` / `--lime-soft` | `#C0EF00` / `#D6FF33` / `rgba(192,239,0,0.16)` | Bitter Lime primary CTAs, active pill tabs, `+` FAB, active card ring |
| `--accent` / `--accent-text` / `--accent-soft` | `#935FF0` / `#C2A3FF` / `rgba(147,95,240,0.18)` | Lavender Indigo brand metrics, focus states, Expense series |
| `--brand-violet-gradient` | `linear-gradient(145deg, #9F74FA 0%, #935FF0 55%, #7E48E4 100%)` | Signature 2×2 metric block & Planning hero surface |
| `--brand-glass-shine` | Diagonal translucent highlight (`rgba(255,255,255,0.22)`) | Subtle diagonal sheen across Lavender Indigo hero blocks |
| `--success*` / `--warning*` / `--danger*` | `#4ADE80` / `#FBBF24` / `#FB7185` | Semantic income, caution, and destructive states |

## 2. Brand Logo & Iconography
- **App Logo PNGs:** `public/icons/dailywise-logo.png` (`1024×1024` master), `public/icons/icon-512.png`, `public/icons/icon-192.png` — geometric `"D"` wallet-spine monogram in Lavender Indigo (`#935FF0`), crisp white spine fold, and Bitter Lime (`#C0EF00`) daily pulse dot on `#161618`.
- **UI Icons:** `lucide-react` standardized at `16px`–`20px`; category visual mapping centralized in `src/lib/categoryIcons.tsx` (pastel-lavender/bitter-lime `44×44px` rounded-square tiles in lists, circular `#242428` badges in Category grids).

## 3. Typography & Radius Scale
- **Display & Metrics:** `Space Grotesk` (`--font-display`, weights `500/600/700`) via `.font-display` and `.metric-value` (`tabular-nums`, `"tnum" 1, "cv01" 1`).
- **Body & UI:** `Plus Jakarta Sans` (`--font-plus-jakarta`, weights `400/500/600/700`).
- **No Visual Main Page Titles:** Top-level routes retain an accessible `sr-only` `<h1>`; hierarchy is driven by hero cards, metrics, and `.section-title`.
- **Radii:** `--radius-sm` (`12px`), `--radius-md` (`16px`), `--radius-lg` (`22px` cards), `--radius-xl` (`28px` modals), `--radius-pill` (`9999px` buttons, pills, tabs, badges).

## 4. Shared UI Primitives (`src/components/ui/`)
- **`Button`:** Pill-rounded (`rounded-full`, `min-h-[44px]`). `primary` = Bitter Lime (`#C0EF00` on `#161618` ink), `accent` = Lavender Indigo (`#935FF0`), `secondary` = charcoal bordered, `ghost`, `danger`.
- **`Modal`:** `rounded-t-[28px] sm:rounded-[28px]` sheet on `--surface` (`#1E1E22`), `font-display` title, circular `44×44px` close button, focus trap, Escape restore, and mobile safe-area bottom padding.
- **`CustomSelect`:** `min-h-[44px]`, keyboard navigation (`ArrowUp`/`ArrowDown`/`Enter`/`Escape`), Escape-isolated from parent modals.
- **`States`:** `LoadingState` (Bitter Lime spinner), `EmptyState` (circular Lavender Indigo icon badge + `font-display` title), `ErrorState`.
- **`Badge`:** Reusable semantic pill (`neutral`, `lime`, `violet`, `success`, `warning`, `danger`).

## 5. Responsive & iPhone/iPad Discipline
- **3-State Adaptive Navigation (`AppShell.tsx`):**
  - **iPhone (`< 768px`):** Fixed bottom dock (`70px` + safe-area inset) with centered `48×48px` Bitter Lime `+` FAB.
  - **iPad Portrait & Landscape (`768px–1279px`):** `92px` labeled Left Icon Rail (Dailywise PNG logo + icon & label for all 4 destinations).
  - **Wide Desktop (`1280px+`):** `232px` Left Sidebar Rail with full labels and `+ Quick Add` pill.
- **iOS/iPadOS Native Ergonomics:** `min-h-[44px]` touch targets everywhere, `16px` input font-size below `768px` (prevents iOS Safari auto-zoom), `-webkit-tap-highlight-color: transparent`, full safe-area insets (`top`, `bottom`, `left`, `right`), and `prefers-reduced-motion` support.

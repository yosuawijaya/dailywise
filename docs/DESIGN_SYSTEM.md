# Design System

Source of truth: `src/app/globals.css` (tokens) + `src/components/ui/*` (primitives). Calm, minimal, finance-grade. Mobile-first.

## Tokens (CSS variables; light theme only)
| Token | Value | Use |
|---|---|---|
| `--bg` | #F7F8FA | Page background |
| `--surface` / `--surface-subtle` | #FFFFFF / #F1F3F7 | Cards / hovers, insets |
| `--text-primary/secondary/muted` | #17191E / #59606D / #606774 | Text hierarchy |
| `--border` / `--border-strong` | #E9EBEF / #CBD1DC | Dividers / inputs |
| `--accent`, `--accent-text`, `--accent-soft` | #7197D5, #2D5CA8 | Brand blue |
| `--success*` / `--warning*` / `--danger*` | green / amber / red | Status; use `*-text` for text, `*-soft` for fills |
| `--shadow-card`, `--shadow-elevated` | | Elevation |

Use tokens via Tailwind arbitrary values: `bg-[var(--surface)]`, `text-[var(--text-secondary)]`. Don't add raw hex in components (exceptions already exist in Button `accent`/`danger` for contrast).

## Utility classes (globals.css)
- `.surface-card` (radius 22px, border) · `.surface-card-elevated` (radius 24px + shadow)
- `.glass-chrome` — blur glass, **only** top bar and mobile bottom nav
- `.tabular-nums` — all money figures

## Typography
Plus Jakarta Sans (400/500/600/700) via `next/font`. Common sizes: `text-sm` body, `text-xs`/`text-[11px]` labels, `text-2xl`/`text-3xl` headline numbers.

## Shape & sizing
- Radii: inputs/buttons 12–16px (`rounded-[14px]` most common), cards 22–24px.
- Tap targets ≥ 44px (`min-h-[44px]`; Button `md` = 44px, `icon` = 44×44).
- Input pattern: `w-full min-h-[44px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 text-sm`.

## Primitives
- `Button` — variants `primary | accent | secondary | ghost | danger`; sizes `sm | md | lg | icon`; defaults `type="button"`.
- `Modal` — framer-motion; bottom sheet on mobile, centered on `sm+`; backdrop `bg-black/40`.
- `CustomSelect` — accessible custom dropdown (use instead of native `<select>` for consistency).
- `LoadingState`, `EmptyState`, `ErrorState` — every data view must handle all three.
- Icons: `lucide-react`. Charts: `recharts` (Insights only).

## Accessibility & motion (enforced globally)
- `:focus-visible` 2px `--accent-text` outline; skip link to `#main-content` in AppShell.
- Pointer cursor on interactive elements; `not-allowed` on disabled.
- `prefers-reduced-motion` disables animations/transitions.
- Every screen must work in light + dark and at 360px width.
- Never convey status by color alone; pair with text/icon.

---
name: ui-ux
description: Dailywise UI/UX implementation guide — tokens, primitives, layout, accessibility, motion. Use when building or editing pages, components, modals, charts, or styles.
---

# UI/UX Implementation

Reference: `docs/DESIGN_SYSTEM.md` (tokens, sizes). Open `src/app/globals.css` only if adding tokens.

## Workflow
1. Reuse before creating: check `src/components/ui/` (Button, Modal, CustomSelect, States) and an existing similar screen; copy its structure.
2. Style with token variables (`bg-[var(--surface)]`, `text-[var(--text-muted)]`, `border-[var(--border)]`) and `cn()` for conditional classes.
3. Mobile-first: design at 360px, enhance with `sm:`/`lg:`. Bottom nav occupies the bottom on mobile — keep primary content clear of it (match existing page padding).
4. Every data view: loading (`LoadingState`), empty (`EmptyState` with a clear next action), error (`ErrorState`).

## Rules
- Money: `formatMoney()` + `.tabular-nums`; show currency; negative/deficit states use `--danger-text` plus text, never color alone.
- Tap targets ≥ 44px; icon-only buttons need `aria-label`.
- Forms: label every input (`<label htmlFor>`), inline validation messages, disable submit while saving, toast on success/failure via `useToast()`.
- Modals via `Modal` (bottom sheet on mobile). Destructive actions need a confirm modal with `danger` button.
- Motion: framer-motion, short (≤ 200ms) and purposeful; global reduced-motion rule already applies.
- Glass effect only on top bar / bottom nav (`.glass-chrome`).
- Verify both light and dark themes; check contrast of any new color pair (WCAG AA).
- Copy: plain, specific, calm. No placeholder text, lorem ipsum, or "coming soon".

## Verify
Run `npm run dev`, check the screen at mobile and desktop widths in light + dark, keyboard-tab through it (visible focus, logical order).

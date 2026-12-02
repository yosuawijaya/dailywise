# Dailywise — Agent Instructions

Dailywise: local-first PWA budgeting companion. Core promise: tell the user a **safe daily spending allowance** even when upcoming expenses are uncertain (min/expected/max estimates + emergency reserve). No backend, no accounts; all data in IndexedDB.

## Session start (low-context workflow)
1. Read `AGENTS.md` → `docs/AI_CONTEXT.md` → `docs/PROGRESS.md`.
2. Open only files relevant to the task (file map in `AI_CONTEXT.md`). Use grep/line ranges; never scan the whole repo or read `package-lock.json`.
3. Load a skill from `.agents/skills/` when the task matches: `dailywise-dev`, `budget-calculations`, `ui-ux`, `testing-debugging`.

## Stack & conventions
- Next.js 16 App Router (`src/app`), React 19, TypeScript strict, Tailwind v4, Dexie 4, Vitest. Path alias `@/` → `src/`.
- Domain types live only in `src/types/domain.ts`. Persistence/mutations only in `src/lib/db.ts`. Financial math only in `src/features/calculations/engine.ts` (pure, no React/DB).
- UI reads data via `useDailywiseData()`; never recompute money in components.
- Money = **integer minor units** everywhere. Convert only at input (`toMinorUnits`) and display (`formatMoney`). Never mix currencies in a sum.

## Non-negotiables
- No placeholder/stub/TODO implementations, fake data, or "coming soon" UI. Ship complete or don't ship.
- Minimal diffs: change only what the task needs. No drive-by refactors, renames, or reformatting.
- Financial logic changes require tests in `engine.test.ts` with hand-verified expected values.
- UI follows `docs/DESIGN_SYSTEM.md` (CSS tokens, 44px tap targets, focus rings, light+dark, reduced motion).
- Before finishing: `npx tsc --noEmit`, `npm run lint`, `npm test` pass.
- After significant work: update `docs/PROGRESS.md` (done, decisions, open issues, next steps) and any doc the change made stale.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

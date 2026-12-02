---
name: dailywise-dev
description: Workflow for implementing features or fixes in the Dailywise Next.js app (pages, data layer, components). Use for any Dailywise feature work, refactor, or bug fix that touches src/.
---

# Dailywise Development

## Before coding
1. Read `docs/AI_CONTEXT.md` file map; open only the files on the path of the change.
2. Locate symbols with grep before opening files; read line ranges for files > 200 lines (pages and modals are 250–600 lines).
3. Using a Next.js API (routing, `next/navigation`, metadata, caching, Suspense)? Check `node_modules/next/dist/docs/` first — Next 16 with `cacheComponents` differs from older versions.

## Where code goes
| Change | Location |
|---|---|
| New type/field | `src/types/domain.ts` |
| Persistence / mutation | `src/lib/db.ts` (wrap multi-table writes in `db.transaction("rw", ...)`) |
| Money math | `src/features/calculations/engine.ts` → load `budget-calculations` skill |
| Derived data for UI | `src/hooks/useDailywiseData.ts` |
| Reusable UI | `src/components/ui/` → load `ui-ux` skill |
| Feature modal | `src/components/<feature>/` |
| Route | `src/app/<route>/page.tsx` with `"use client"` |

## Patterns to follow
- Read data: `const { isLoading, budgets, calculationsById, settings } = useDailywiseData();` Render `LoadingState` while `isLoading`.
- Write data: call `db.ts` functions; UI updates automatically through `useLiveQuery`. Report outcome with `useToast()`.
- Money input: `toMinorUnits(value, currency)`; display: `formatMoney(minor, currency, ...)`.
- Dates: `getTodayISO()`, `YYYY-MM-DD` string comparisons; never `new Date("YYYY-MM-DD")` for local dates.
- Persisted shape change: follow checklist in `docs/DATABASE.md`.

## Done criteria
- Feature is complete end-to-end (no stubs), handles empty/error/loading states.
- `npx tsc --noEmit`, `npm run lint`, `npm test` pass.
- `docs/PROGRESS.md` updated; other docs updated if they became inaccurate.

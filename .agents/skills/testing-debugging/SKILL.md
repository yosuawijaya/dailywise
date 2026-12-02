---
name: testing-debugging
description: How to test and debug Dailywise — Vitest setup, test patterns for the engine and IndexedDB, quality gates, and common environment failures. Use when writing tests, fixing failing tests/builds, or diagnosing bugs.
---

# Testing & Debugging

## Setup
- Vitest (`vitest.config.ts`): node environment, `src/**/*.test.ts`, alias `@/`.
- Existing suites: `src/features/calculations/engine.test.ts` (pure engine), `src/lib/backup.test.ts` (Dexie via `import "fake-indexeddb/auto"`, clears tables in `beforeEach`).
- No React component test or E2E setup exists. Adding one (e.g. jsdom + Testing Library, Playwright) is a deliberate decision → record it in `docs/PROGRESS.md`.

## Quality gates (run before declaring done)
```bash
npx tsc --noEmit
npm run lint
npm test
npm run build   # for routing/config changes or before release
```
Keep output small: `npm test 2>&1 | tail -30`.

## Test patterns
- Engine: build plain `Budget`/`Expense`/`Transaction` objects, pass fixed `asOfDate`, assert exact minor-unit values.
- DB: call real `db.ts` functions against fake-indexeddb; assert both tables after atomic operations (e.g. record then delete reverts occurrences).
- One behavior per test; name it after the rule being protected.
- Bug fix → write a failing test reproducing it first.

## Debugging approach
1. Reproduce; identify the layer (engine vs db vs hook vs UI) before reading code.
2. Money wrong → test the engine directly with the same inputs. Data wrong → inspect IndexedDB (DevTools → Application → IndexedDB → DailywiseDB).
3. UI not updating → mutation probably bypassed `db.ts` or wrote outside a Dexie transaction.
4. Stale app after deploy → service worker cache (`dailywise-shell-v1` in `public/sw.js`); unregister in DevTools.
5. Hydration/Suspense errors → `cacheComponents` is on; check `node_modules/next/dist/docs/`.

## Known environment failure
`Cannot find module './rolldown-binding.wasi.cjs'` / missing `@next/swc-*` → `node_modules` installed on a different OS/CPU. Fix: `rm -rf node_modules && npm ci`. Never copy `node_modules` between machines.

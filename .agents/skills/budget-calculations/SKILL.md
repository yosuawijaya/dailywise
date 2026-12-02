---
name: budget-calculations
description: Rules and formulas for Dailywise financial logic — daily allowance, scenarios, reserve, expense occurrences, currency minor units. Use when touching engine.ts, currency.ts, date.ts day counting, or any code that computes or displays money amounts.
---

# Budget Calculations

Engine: `src/features/calculations/engine.ts` (pure; inputs → `BudgetCalculation`). Tests: `engine.test.ts`.

## Formula (per scenario s ∈ low/medium/high)
```
B = budget.totalAmount
A = Σ transaction.amount for this budget (includes reserve_usage)
F = Σ fixedAmount × remainingOccurrences        (fixed expenses)
E_s = Σ unit_s × remainingOccurrences           (estimated; low=min, medium=expected, high=max)
remaining = B − A − F − E_s                     (may be negative → isOverBudget, deficit = |remaining|)
reserve   = remaining > 0 ? round(remaining × R / 100) : 0     (R clamped 0..100)
spendable = max(0, remaining − reserve)
daily     = D > 0 ? floor(spendable / (D × factor)) × factor : 0
```
- `remainingOccurrences = 0` if status `paid|completed`, else `max(0, total − completed)`.
- `D` = active weekdays from `max(today, startDate)` to `endDate` inclusive; 0 after end.
- `factor` = 10^decimals (HKD/USD… = 100; JPY/IDR/TWD/KRW = 1).
- `safeDailyBudget` = high.daily; `flexibleDailyBudget` = medium.daily.
- `utilizationPercentage = round(A / B × 100)`.

## Accuracy rules
- Integer minor units only. No floats in sums; `Math.round` only at input conversion and reserve.
- Daily allowance always floors to whole major units (PRD: HKD 94.50 / 4 → HKD 23).
- Never sum across currencies; use `aggregateByCurrency` (active budgets only).
- Recording an actual must decrement remaining occurrences in the same transaction (`recordActualForExpense`) → no double counting of planned vs actual.
- Filter by `budgetId` inside the engine; never trust callers to pre-filter.
- Engine must stay pure: accept `asOfDate` for determinism; no `Date.now()` beyond the default.

## Changing logic
1. Write the expected numbers by hand first (show the arithmetic in the test name or comment).
2. Add/adjust tests in `engine.test.ts` using `asOfDate`; cover zero days, over-budget, reserve 0/100, zero-decimal currency.
3. Update the engine; keep `BudgetCalculation`/`ScenarioResult` fields in `domain.ts` in sync.
4. Check `CalculationBreakdown.tsx` still explains the math correctly.
5. Record the decision in `docs/PROGRESS.md`.

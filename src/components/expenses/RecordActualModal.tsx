"use client";

import * as React from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { recordActualForExpense } from "@/lib/db";
import { formatMoney, fromMinorUnits, toMinorUnits } from "@/lib/currency";
import { getTodayISO } from "@/lib/date";
import type { Budget, Expense } from "@/types/domain";
import { useToast } from "@/components/providers/AppProviders";

interface RecordActualModalProps {
  open: boolean;
  onClose: () => void;
  budget: Budget;
  expense: Expense | null;
}

export function RecordActualModal(props: RecordActualModalProps) {
  if (!props.open || !props.expense) return null;
  return (
    <RecordActualModalInner
      key={`${props.expense.id}-${props.expense.completedOccurrences}`}
      open={props.open}
      onClose={props.onClose}
      budget={props.budget}
      expense={props.expense}
    />
  );
}

function RecordActualModalInner({
  open,
  onClose,
  budget,
  expense,
}: Omit<RecordActualModalProps, "expense"> & { expense: Expense }) {
  const { showToast } = useToast();
  const suggestedMinor =
    expense.type === "fixed" ? expense.fixedAmount : expense.expectedAmount;
  const nextOccurrence = Math.min(expense.totalOccurrences, expense.completedOccurrences + 1);

  const [amountInput, setAmountInput] = React.useState(
    String(fromMinorUnits(suggestedMinor, budget.currency))
  );
  const [date, setDate] = React.useState(getTodayISO());
  const [description, setDescription] = React.useState(
    expense.totalOccurrences > 1
      ? `${expense.name} (${nextOccurrence}/${expense.totalOccurrences})`
      : expense.name
  );
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed = Number(amountInput);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setError("Enter a valid actual amount greater than zero.");
      return;
    }

    setSubmitting(true);
    try {
      await recordActualForExpense({
        expenseId: expense.id,
        amount: toMinorUnits(parsed, budget.currency),
        date,
        description,
      });
      showToast(`Recorded actual for "${expense.name}" and recalculated budget`);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to record actual expense.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Record Actual: ${expense.name}`}
      description={
        expense.totalOccurrences > 1
          ? `Occurrence ${nextOccurrence} of ${expense.totalOccurrences}. Recording removes this occurrence from future estimates.`
          : "Marks this planned expense as paid and removes it from future obligations."
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div
            role="alert"
            className="rounded-[14px] border border-[var(--danger)]/40 bg-[var(--danger-soft)] px-4 py-3 text-sm font-medium text-[var(--danger-text)]"
          >
            {error}
          </div>
        )}

        <div className="rounded-[14px] bg-[var(--surface-subtle)] p-3.5 text-xs text-[var(--text-secondary)] space-y-1">
          {expense.type === "estimated" ? (
            <p className="tabular-nums">
              Estimated range:{" "}
              <strong className="text-[var(--text-primary)]">
                {formatMoney(expense.minimumAmount, budget.currency)} to{" "}
                {formatMoney(expense.maximumAmount, budget.currency)}
              </strong>{" "}
              (expected {formatMoney(expense.expectedAmount, budget.currency)})
            </p>
          ) : (
            <p className="tabular-nums">
              Planned fixed amount:{" "}
              <strong className="text-[var(--text-primary)]">
                {formatMoney(expense.fixedAmount, budget.currency)}
              </strong>
            </p>
          )}
          <p>
            If your actual cost is lower than your worst-case estimate, the difference is freed back into your safe daily allowance.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label htmlFor="actual-amount" className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">
              Actual Amount ({budget.currency})
            </label>
            <input
              id="actual-amount"
              type="number"
              inputMode="decimal"
              step="any"
              min="0"
              required
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              className="w-full min-h-[44px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 text-sm tabular-nums text-[var(--text-primary)]"
            />
          </div>

          <div>
            <label htmlFor="actual-date" className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">
              Date Paid
            </label>
            <input
              id="actual-date"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full min-h-[44px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 text-sm text-[var(--text-primary)]"
            />
          </div>
        </div>

        <div>
          <label htmlFor="actual-desc" className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">
            Transaction Note
          </label>
          <input
            id="actual-desc"
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full min-h-[44px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 text-sm text-[var(--text-primary)]"
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[var(--border)]">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={submitting}>
            {submitting ? "Recording..." : "Record & Recalculate"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

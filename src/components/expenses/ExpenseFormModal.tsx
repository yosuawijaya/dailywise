"use client";

import * as React from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { CustomSelect } from "@/components/ui/Select";
import { createExpense, updateExpense } from "@/lib/db";
import { formatMoney, fromMinorUnits, toMinorUnits } from "@/lib/currency";
import { getTodayISO } from "@/lib/date";
import {
  type Budget,
  type Expense,
  type ExpenseFrequency,
  type ExpenseType,
  type TransactionCategory,
} from "@/types/domain";
import { useDailywiseData } from "@/hooks/useDailywiseData";
import { useToast } from "@/components/providers/AppProviders";
import { cn } from "@/lib/utils";

interface ExpenseFormModalProps {
  open: boolean;
  onClose: () => void;
  budget: Budget;
  editingExpense?: Expense | null;
}

export function ExpenseFormModal(props: ExpenseFormModalProps) {
  if (!props.open) return null;
  return (
    <ExpenseFormModalInner
      key={props.editingExpense?.id ?? `new-${props.budget.id}`}
      {...props}
    />
  );
}

function ExpenseFormModalInner({
  open,
  onClose,
  budget,
  editingExpense,
}: ExpenseFormModalProps) {
  const { showToast } = useToast();
  const { expenseCategories } = useDailywiseData();
  const isEditing = Boolean(editingExpense);

  const [type, setType] = React.useState<ExpenseType>(editingExpense?.type ?? "estimated");
  const [name, setName] = React.useState(editingExpense?.name ?? "");
  const [category, setCategory] = React.useState<TransactionCategory>(
    editingExpense?.category ?? "Transportation"
  );
  const [fixedInput, setFixedInput] = React.useState(
    editingExpense?.fixedAmount
      ? String(fromMinorUnits(editingExpense.fixedAmount, budget.currency))
      : ""
  );
  const [minInput, setMinInput] = React.useState(
    editingExpense?.minimumAmount
      ? String(fromMinorUnits(editingExpense.minimumAmount, budget.currency))
      : ""
  );
  const [expInput, setExpInput] = React.useState(
    editingExpense?.expectedAmount
      ? String(fromMinorUnits(editingExpense.expectedAmount, budget.currency))
      : ""
  );
  const [maxInput, setMaxInput] = React.useState(
    editingExpense?.maximumAmount
      ? String(fromMinorUnits(editingExpense.maximumAmount, budget.currency))
      : ""
  );
  const [frequency, setFrequency] = React.useState<ExpenseFrequency>(
    editingExpense?.frequency ?? "multiple"
  );
  const [occurrencesInput, setOccurrencesInput] = React.useState(
    String(editingExpense?.totalOccurrences ?? 1)
  );
  const [schedule, setSchedule] = React.useState(editingExpense?.schedule ?? "");
  const [nextDueDate, setNextDueDate] = React.useState(
    editingExpense?.nextDueDate ??
      (budget.startDate > getTodayISO() ? budget.startDate : getTodayISO())
  );
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const occCount = Math.max(1, Math.floor(Number(occurrencesInput) || 1));
  const previewMin = toMinorUnits(Number(minInput) || 0, budget.currency) * occCount;
  const previewExp = toMinorUnits(Number(expInput) || 0, budget.currency) * occCount;
  const previewMax = toMinorUnits(Number(maxInput) || 0, budget.currency) * occCount;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Please enter an expense name.");
      return;
    }

    const totalOccurrences = Math.max(1, Math.floor(Number(occurrencesInput) || 1));

    if (type === "fixed") {
      const fixedVal = Number(fixedInput);
      if (!Number.isFinite(fixedVal) || fixedVal <= 0) {
        setError("Fixed amount must be greater than zero.");
        return;
      }
      setSubmitting(true);
      try {
        const fixedAmount = toMinorUnits(fixedVal, budget.currency);
        if (editingExpense) {
          await updateExpense(editingExpense.id, {
            type: "fixed",
            name: trimmedName,
            category,
            fixedAmount,
            minimumAmount: 0,
            expectedAmount: 0,
            maximumAmount: 0,
            frequency,
            totalOccurrences,
            schedule: schedule.trim() || (totalOccurrences > 1 ? `${totalOccurrences} payments` : "One-time"),
            nextDueDate,
          });
          showToast(`Updated "${trimmedName}"`);
        } else {
          await createExpense({
            budgetId: budget.id,
            type: "fixed",
            name: trimmedName,
            category,
            fixedAmount,
            minimumAmount: 0,
            expectedAmount: 0,
            maximumAmount: 0,
            frequency,
            totalOccurrences,
            schedule: schedule.trim() || (totalOccurrences > 1 ? `${totalOccurrences} payments` : "One-time"),
            nextDueDate,
          });
          showToast(`Added fixed expense "${trimmedName}"`);
        }
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to save expense.");
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Estimated expense validation
    const minVal = Number(minInput);
    const expVal = Number(expInput);
    const maxVal = Number(maxInput);

    if (
      !Number.isFinite(minVal) ||
      !Number.isFinite(expVal) ||
      !Number.isFinite(maxVal) ||
      minVal < 0 ||
      maxVal <= 0
    ) {
      setError("Enter valid non-negative minimum, expected, and maximum amounts.");
      return;
    }

    if (minVal > expVal || expVal > maxVal) {
      setError("Expected amount must be between the minimum and maximum amounts.");
      return;
    }

    setSubmitting(true);
    try {
      const minimumAmount = toMinorUnits(minVal, budget.currency);
      const expectedAmount = toMinorUnits(expVal, budget.currency);
      const maximumAmount = toMinorUnits(maxVal, budget.currency);

      if (editingExpense) {
        await updateExpense(editingExpense.id, {
          type: "estimated",
          name: trimmedName,
          category,
          fixedAmount: 0,
          minimumAmount,
          expectedAmount,
          maximumAmount,
          frequency,
          totalOccurrences,
          schedule: schedule.trim() || (totalOccurrences > 1 ? `${totalOccurrences} times` : "One-time"),
          nextDueDate,
        });
        showToast(`Updated "${trimmedName}"`);
      } else {
        await createExpense({
          budgetId: budget.id,
          type: "estimated",
          name: trimmedName,
          category,
          fixedAmount: 0,
          minimumAmount,
          expectedAmount,
          maximumAmount,
          frequency,
          totalOccurrences,
          schedule: schedule.trim() || (totalOccurrences > 1 ? `${totalOccurrences} times` : "One-time"),
          nextDueDate,
        });
        showToast(`Added estimated expense "${trimmedName}"`);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save expense.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? "Edit Planned Expense" : "Add Planned Expense"}
      maxWidthClass="max-w-xl"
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

        <div>
          <span className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">
            Expense Type
          </span>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Expense type">
            <button
              type="button"
              role="radio"
              aria-checked={type === "estimated"}
              onClick={() => setType("estimated")}
              className={cn(
                "min-h-[44px] rounded-[12px] px-3 text-sm font-semibold border transition-colors",
                type === "estimated"
                  ? "bg-[var(--text-primary)] text-[var(--surface)] border-transparent"
                  : "bg-[var(--surface)] text-[var(--text-secondary)] border-[var(--border-strong)] hover:bg-[var(--surface-subtle)]"
              )}
            >
              Estimated Range
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={type === "fixed"}
              onClick={() => setType("fixed")}
              className={cn(
                "min-h-[44px] rounded-[12px] px-3 text-sm font-semibold border transition-colors",
                type === "fixed"
                  ? "bg-[var(--text-primary)] text-[var(--surface)] border-transparent"
                  : "bg-[var(--surface)] text-[var(--text-secondary)] border-[var(--border-strong)] hover:bg-[var(--surface-subtle)]"
              )}
            >
              Fixed Amount
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label htmlFor="exp-name" className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">
              Expense Name
            </label>
            <input
              id="exp-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={type === "estimated" ? "e.g., Transportation" : "e.g., Subscription"}
              className="w-full min-h-[44px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
          </div>

          <div>
            <label htmlFor="exp-cat" className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">
              Category
            </label>
            <CustomSelect
              id="exp-cat"
              value={category}
              onChange={(val) => setCategory(val as TransactionCategory)}
              options={expenseCategories.map((cat) => ({
                value: cat,
                label: cat,
              }))}
            />
          </div>
        </div>

        {type === "fixed" ? (
          <div>
            <label htmlFor="exp-fixed" className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">
              Fixed Amount per Occurrence ({budget.currency})
            </label>
            <input
              id="exp-fixed"
              type="number"
              inputMode="decimal"
              step="any"
              min="0"
              required
              value={fixedInput}
              onChange={(e) => setFixedInput(e.target.value)}
              placeholder="50"
              className="w-full min-h-[44px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 text-sm tabular-nums text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label htmlFor="exp-min" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  Min ({budget.currency})
                </label>
                <input
                  id="exp-min"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  required
                  value={minInput}
                  onChange={(e) => setMinInput(e.target.value)}
                  placeholder="20"
                  className="w-full min-h-[44px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-sm tabular-nums text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
              </div>
              <div>
                <label htmlFor="exp-expected" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  Expected ({budget.currency})
                </label>
                <input
                  id="exp-expected"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  required
                  value={expInput}
                  onChange={(e) => setExpInput(e.target.value)}
                  placeholder="30"
                  className="w-full min-h-[44px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-sm tabular-nums text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
              </div>
              <div>
                <label htmlFor="exp-max" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  Max ({budget.currency})
                </label>
                <input
                  id="exp-max"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  required
                  value={maxInput}
                  onChange={(e) => setMaxInput(e.target.value)}
                  placeholder="40"
                  className="w-full min-h-[44px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-sm tabular-nums text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
              </div>
            </div>

            {previewMax > 0 && (
              <div className="rounded-[14px] bg-[var(--surface-subtle)] px-3.5 py-2.5 text-xs text-[var(--text-secondary)] flex flex-wrap items-center justify-between gap-2 tabular-nums">
                <span>
                  Low: <strong className="text-[var(--text-primary)]">{formatMoney(previewMin, budget.currency)}</strong>
                </span>
                <span>
                  Medium: <strong className="text-[var(--text-primary)]">{formatMoney(previewExp, budget.currency)}</strong>
                </span>
                <span>
                  High (Safe): <strong className="text-[var(--text-primary)]">{formatMoney(previewMax, budget.currency)}</strong>
                </span>
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label htmlFor="exp-occ" className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">
              Occurrences
            </label>
            <input
              id="exp-occ"
              type="number"
              inputMode="numeric"
              min="1"
              max="365"
              required
              value={occurrencesInput}
              onChange={(e) => setOccurrencesInput(e.target.value)}
              className="w-full min-h-[44px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 text-sm tabular-nums text-[var(--text-primary)]"
            />
          </div>

          <div>
            <label htmlFor="exp-freq" className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">
              Frequency
            </label>
            <CustomSelect
              id="exp-freq"
              value={frequency}
              onChange={(val) => setFrequency(val as ExpenseFrequency)}
              options={[
                { value: "once", label: "One-time" },
                { value: "multiple", label: "Multiple times" },
                { value: "daily", label: "Daily" },
                { value: "weekly", label: "Weekly" },
                { value: "monthly", label: "Monthly" },
                { value: "quarterly", label: "Quarterly" },
                { value: "yearly", label: "Yearly" },
              ]}
            />
          </div>

          <div>
            <label htmlFor="exp-due" className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">
              Next Due Date
            </label>
            <input
              id="exp-due"
              type="date"
              required
              value={nextDueDate}
              onChange={(e) => setNextDueDate(e.target.value)}
              className="w-full min-h-[44px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-sm text-[var(--text-primary)]"
            />
          </div>
        </div>

        <div>
          <label htmlFor="exp-schedule" className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">
            Schedule Note (optional)
          </label>
          <input
            id="exp-schedule"
            type="text"
            value={schedule}
            onChange={(e) => setSchedule(e.target.value)}
            placeholder="e.g., 3 campus trips, Due Friday"
            className="w-full min-h-[44px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[var(--border)]">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={submitting}>
            {submitting ? "Saving..." : isEditing ? "Save Changes" : "Add Expense"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

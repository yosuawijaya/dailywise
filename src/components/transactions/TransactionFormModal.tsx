"use client";

import * as React from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { CustomSelect } from "@/components/ui/Select";
import { createTransaction, updateTransaction } from "@/lib/db";
import { fromMinorUnits, toMinorUnits } from "@/lib/currency";
import { getTodayISO } from "@/lib/date";
import {
  type Budget,
  type Transaction,
  type TransactionCategory,
  type TransactionType,
} from "@/types/domain";
import { useDailywiseData } from "@/hooks/useDailywiseData";
import { useToast } from "@/components/providers/AppProviders";
import { cn } from "@/lib/utils";

interface TransactionFormModalProps {
  open: boolean;
  onClose: () => void;
  budgets: Budget[];
  defaultBudgetId?: string;
  defaultType?: TransactionType;
  editingTransaction?: Transaction | null;
}

export function TransactionFormModal(props: TransactionFormModalProps) {
  if (!props.open) return null;
  return (
    <TransactionFormModalInner
      key={
        props.editingTransaction?.id ??
        `new-${props.defaultBudgetId ?? ""}-${props.defaultType ?? "expense"}`
      }
      {...props}
    />
  );
}

function TransactionFormModalInner({
  open,
  onClose,
  budgets,
  defaultBudgetId,
  defaultType = "expense",
  editingTransaction,
}: TransactionFormModalProps) {
  const { showToast } = useToast();
  const { expenseCategories, incomeCategories } = useDailywiseData();
  const isEditing = Boolean(editingTransaction);

  const initialBudget =
    (editingTransaction
      ? budgets.find((item) => item.id === editingTransaction.budgetId)
      : undefined) ??
    budgets.find((b) => b.id === defaultBudgetId) ??
    budgets.find((b) => b.isDefault && b.status === "active") ??
    budgets.find((b) => b.status === "active") ??
    budgets[0];

  const initialType: TransactionType = editingTransaction?.type ?? defaultType;

  const [budgetId, setBudgetId] = React.useState(
    editingTransaction?.budgetId ?? initialBudget?.id ?? ""
  );
  const [type, setType] = React.useState<TransactionType>(initialType);
  const [amountInput, setAmountInput] = React.useState(
    editingTransaction
      ? String(fromMinorUnits(editingTransaction.amount, initialBudget?.currency ?? "HKD"))
      : ""
  );
  const [category, setCategory] = React.useState<TransactionCategory>(
    editingTransaction?.category ?? (initialType === "income" ? "Salary" : "Food")
  );
  const [date, setDate] = React.useState(editingTransaction?.date ?? getTodayISO());
  const [description, setDescription] = React.useState(editingTransaction?.description ?? "");
  const [notes, setNotes] = React.useState(editingTransaction?.notes ?? "");
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const selectedBudget = budgets.find((b) => b.id === budgetId);
  const isIncome = type === "income";
  const categoryList: readonly string[] = React.useMemo(() => {
    const base = isIncome ? incomeCategories : expenseCategories;
    return base.includes(category) ? base : [...base, category];
  }, [isIncome, incomeCategories, expenseCategories, category]);

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    if (nextType === "income" && !incomeCategories.includes(category)) {
      setCategory("Salary");
    } else if (nextType !== "income" && !expenseCategories.includes(category)) {
      setCategory("Food");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!selectedBudget) {
      setError("Please select a budget for this transaction.");
      return;
    }

    const parsedAmount = Number(amountInput);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError("Transaction amount must be greater than zero.");
      return;
    }

    setSubmitting(true);
    try {
      const minorAmount = toMinorUnits(parsedAmount, selectedBudget.currency);
      if (editingTransaction) {
        await updateTransaction(editingTransaction.id, {
          budgetId: selectedBudget.id,
          type,
          amount: minorAmount,
          category,
          date,
          description: description.trim() || category,
          notes: notes.trim() || undefined,
        });
        showToast("Transaction updated");
      } else {
        await createTransaction({
          budgetId: selectedBudget.id,
          type,
          amount: minorAmount,
          category,
          date,
          description: description.trim() || category,
          notes: notes.trim() || undefined,
        });
        showToast("Transaction recorded");
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save transaction.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        isEditing
          ? "Edit Transaction"
          : isIncome
            ? "Add Income"
            : "Add Expense"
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

        <div>
          <label htmlFor="tx-budget" className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">
            Wallet
          </label>
          <CustomSelect
            id="tx-budget"
            value={budgetId}
            onChange={(val) => setBudgetId(val)}
            disabled={isEditing && Boolean(editingTransaction?.expenseId)}
            options={budgets.map((b) => ({
              value: b.id,
              label: b.name,
              sublabel: `${b.currency}${b.status === "archived" ? " · Archived" : ""}`,
            }))}
          />
        </div>

        <div>
          <span className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">
            Type
          </span>
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Transaction type">
            {(
              [
                { value: "expense", label: "Expense" },
                { value: "income", label: "Income (+)" },
                { value: "reserve_usage", label: "Reserve" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={type === opt.value}
                onClick={() => handleTypeChange(opt.value)}
                className={cn(
                  "min-h-[44px] rounded-[12px] px-2.5 text-xs sm:text-sm font-semibold border transition-colors",
                  type === opt.value
                    ? opt.value === "income"
                      ? "bg-[var(--success-text)] text-white border-transparent"
                      : "bg-[var(--text-primary)] text-[var(--surface)] border-transparent"
                    : "bg-[var(--surface)] text-[var(--text-secondary)] border-[var(--border-strong)] hover:bg-[var(--surface-subtle)]"
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label htmlFor="tx-amount" className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">
              Amount ({selectedBudget?.currency ?? "HKD"})
            </label>
            <input
              id="tx-amount"
              type="number"
              inputMode="decimal"
              step="any"
              min="0"
              required
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              placeholder="25"
              className="w-full min-h-[44px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 text-sm tabular-nums text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
          </div>

          <div>
            <label htmlFor="tx-date" className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">
              Date
            </label>
            <input
              id="tx-date"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full min-h-[44px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 text-sm text-[var(--text-primary)]"
            />
          </div>
        </div>

        <div>
          <label htmlFor="tx-category" className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">
            Category
          </label>
          <CustomSelect
            id="tx-category"
            value={category}
            onChange={(val) => setCategory(val as TransactionCategory)}
            options={categoryList.map((cat) => ({
              value: cat,
              label: cat,
            }))}
          />
        </div>

        <div>
          <label htmlFor="tx-desc" className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">
            Description
          </label>
          <input
            id="tx-desc"
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={isIncome ? "e.g., Monthly salary, Freelance payment" : "e.g., Bus fare, Lunch at canteen"}
            className="w-full min-h-[44px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
          />
        </div>

        <div>
          <label htmlFor="tx-notes" className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">
            Notes (optional)
          </label>
          <input
            id="tx-notes"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g., Split with team, receipt #42"
            className="w-full min-h-[44px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[var(--border)]">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={submitting}>
            {submitting
              ? "Saving..."
              : isEditing
                ? "Save Changes"
                : isIncome
                  ? "Record Income"
                  : "Record Expense"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

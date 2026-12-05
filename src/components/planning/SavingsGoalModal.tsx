"use client";

import * as React from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { CustomSelect } from "@/components/ui/Select";
import { createSavingsGoal, updateSavingsGoal } from "@/lib/db";
import { CURRENCY_LIST, fromMinorUnits, toMinorUnits } from "@/lib/currency";
import type { CurrencyCode, SavingsGoal } from "@/types/domain";
import { useToast } from "@/components/providers/AppProviders";

interface SavingsGoalModalProps {
  open: boolean;
  onClose: () => void;
  defaultCurrency: CurrencyCode;
  editingGoal?: SavingsGoal | null;
}

export function SavingsGoalModal(props: SavingsGoalModalProps) {
  if (!props.open) return null;
  return (
    <SavingsGoalModalInner
      key={props.editingGoal?.id ?? `new-goal-${props.defaultCurrency}`}
      {...props}
    />
  );
}

function SavingsGoalModalInner({
  open,
  onClose,
  defaultCurrency,
  editingGoal,
}: SavingsGoalModalProps) {
  const { showToast } = useToast();
  const isEditing = Boolean(editingGoal);

  const [name, setName] = React.useState(editingGoal?.name ?? "");
  const [currency, setCurrency] = React.useState<CurrencyCode>(
    editingGoal?.currency ?? defaultCurrency
  );
  const [targetInput, setTargetInput] = React.useState(
    editingGoal ? String(fromMinorUnits(editingGoal.targetAmount, editingGoal.currency)) : ""
  );
  const [savedInput, setSavedInput] = React.useState(
    editingGoal ? String(fromMinorUnits(editingGoal.savedAmount, editingGoal.currency)) : "0"
  );
  const [targetDate, setTargetDate] = React.useState(editingGoal?.targetDate ?? "");
  const [notes, setNotes] = React.useState(editingGoal?.notes ?? "");
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Please enter a goal name.");
      return;
    }
    const parsedTarget = Number(targetInput);
    if (!Number.isFinite(parsedTarget) || parsedTarget <= 0) {
      setError("Target amount must be greater than zero.");
      return;
    }
    const parsedSaved = Number(savedInput || "0");
    if (!Number.isFinite(parsedSaved) || parsedSaved < 0) {
      setError("Saved amount cannot be negative.");
      return;
    }

    setSubmitting(true);
    try {
      const targetAmount = toMinorUnits(parsedTarget, currency);
      const savedAmount = toMinorUnits(parsedSaved, currency);

      if (editingGoal) {
        await updateSavingsGoal(editingGoal.id, {
          name: trimmedName,
          currency,
          targetAmount,
          savedAmount,
          targetDate: targetDate || undefined,
          notes: notes.trim() || undefined,
        });
        showToast(`Updated "${trimmedName}"`);
      } else {
        await createSavingsGoal({
          name: trimmedName,
          currency,
          targetAmount,
          savedAmount,
          targetDate: targetDate || undefined,
          notes: notes.trim() || undefined,
        });
        showToast(`Created savings goal "${trimmedName}"`);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save goal.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? "Edit Savings Goal" : "New Savings Goal"}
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label
              htmlFor="goal-name"
              className="block text-sm font-medium text-[var(--text-primary)] mb-1.5"
            >
              Goal Name
            </label>
            <input
              id="goal-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Emergency Fund, Japan Trip"
              className="w-full min-h-[44px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
          </div>

          <div>
            <label
              htmlFor="goal-currency"
              className="block text-sm font-medium text-[var(--text-primary)] mb-1.5"
            >
              Currency
            </label>
            <CustomSelect
              id="goal-currency"
              value={currency}
              onChange={(val) => setCurrency(val as CurrencyCode)}
              options={CURRENCY_LIST.map((c) => ({
                value: c.code,
                label: `${c.code} (${c.symbol})`,
              }))}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label
              htmlFor="goal-target"
              className="block text-sm font-medium text-[var(--text-primary)] mb-1.5"
            >
              Target Amount ({currency})
            </label>
            <input
              id="goal-target"
              type="number"
              inputMode="decimal"
              step="any"
              min="0"
              required
              value={targetInput}
              onChange={(e) => setTargetInput(e.target.value)}
              placeholder="5000"
              className="w-full min-h-[44px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-3.5 text-sm tabular-nums text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
          </div>

          <div>
            <label
              htmlFor="goal-saved"
              className="block text-sm font-medium text-[var(--text-primary)] mb-1.5"
            >
              Saved So Far ({currency})
            </label>
            <input
              id="goal-saved"
              type="number"
              inputMode="decimal"
              step="any"
              min="0"
              value={savedInput}
              onChange={(e) => setSavedInput(e.target.value)}
              placeholder="0"
              className="w-full min-h-[44px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-3.5 text-sm tabular-nums text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label
              htmlFor="goal-date"
              className="block text-sm font-medium text-[var(--text-primary)] mb-1.5"
            >
              Target Date (optional)
            </label>
            <input
              id="goal-date"
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className="w-full min-h-[44px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-3.5 text-sm text-[var(--text-primary)]"
            />
          </div>

          <div>
            <label
              htmlFor="goal-notes"
              className="block text-sm font-medium text-[var(--text-primary)] mb-1.5"
            >
              Notes (optional)
            </label>
            <input
              id="goal-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., 6 months living expenses"
              className="w-full min-h-[44px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[var(--border)]">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={submitting}>
            {submitting ? "Saving..." : isEditing ? "Save Changes" : "Create Goal"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

"use client";

import * as React from "react";
import { ArrowLeftRight } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { CustomSelect } from "@/components/ui/Select";
import { createTransfer } from "@/lib/db";
import { toMinorUnits } from "@/lib/currency";
import { getTodayISO } from "@/lib/date";
import type { Budget } from "@/types/domain";
import { useToast } from "@/components/providers/AppProviders";

interface TransferModalProps {
  open: boolean;
  onClose: () => void;
  budgets: Budget[];
  defaultFromBudgetId?: string;
}

export function TransferModal(props: TransferModalProps) {
  if (!props.open) return null;
  return (
    <TransferModalInner
      key={props.defaultFromBudgetId ?? "transfer"}
      {...props}
    />
  );
}

function TransferModalInner({
  open,
  onClose,
  budgets,
  defaultFromBudgetId,
}: TransferModalProps) {
  const { showToast } = useToast();
  const activeBudgets = React.useMemo(
    () => budgets.filter((b) => b.status === "active"),
    [budgets]
  );
  const selectable = activeBudgets.length > 0 ? activeBudgets : budgets;

  const initialFrom =
    selectable.find((b) => b.id === defaultFromBudgetId) ?? selectable[0];

  const [fromBudgetId, setFromBudgetId] = React.useState(initialFrom?.id ?? "");

  const fromBudget = selectable.find((b) => b.id === fromBudgetId) ?? selectable[0];
  const eligibleTargets = React.useMemo(
    () =>
      fromBudget
        ? selectable.filter(
            (b) => b.id !== fromBudget.id && b.currency === fromBudget.currency
          )
        : [],
    [selectable, fromBudget]
  );

  const [toBudgetId, setToBudgetId] = React.useState(eligibleTargets[0]?.id ?? "");
  const [amountInput, setAmountInput] = React.useState("");
  const [date, setDate] = React.useState(getTodayISO());
  const [notes, setNotes] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const effectiveToId = eligibleTargets.some((b) => b.id === toBudgetId)
    ? toBudgetId
    : (eligibleTargets[0]?.id ?? "");

  const handleFromChange = (nextFromId: string) => {
    setFromBudgetId(nextFromId);
    const nextFrom = selectable.find((b) => b.id === nextFromId);
    if (nextFrom) {
      const nextTargets = selectable.filter(
        (b) => b.id !== nextFrom.id && b.currency === nextFrom.currency
      );
      setToBudgetId(nextTargets[0]?.id ?? "");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!fromBudget || !effectiveToId) {
      setError("Select two accounts with the same currency.");
      return;
    }

    const parsedAmount = Number(amountInput);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError("Transfer amount must be greater than zero.");
      return;
    }

    setSubmitting(true);
    try {
      const minorAmount = toMinorUnits(parsedAmount, fromBudget.currency);
      await createTransfer({
        fromBudgetId: fromBudget.id,
        toBudgetId: effectiveToId,
        amount: minorAmount,
        date,
        notes: notes.trim() || undefined,
      });
      const targetName = selectable.find((b) => b.id === effectiveToId)?.name ?? "account";
      showToast(`Transferred to ${targetName}`);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to record transfer.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Transfer Between Accounts"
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
          <label
            htmlFor="transfer-from"
            className="block text-sm font-medium text-[var(--text-primary)] mb-1.5"
          >
            From Account
          </label>
          <CustomSelect
            id="transfer-from"
            value={fromBudget?.id ?? ""}
            onChange={handleFromChange}
            options={selectable.map((b) => ({
              value: b.id,
              label: b.name,
              sublabel: b.currency,
            }))}
          />
        </div>

        <div>
          <label
            htmlFor="transfer-to"
            className="block text-sm font-medium text-[var(--text-primary)] mb-1.5"
          >
            To Account
          </label>
          {eligibleTargets.length === 0 ? (
            <div className="rounded-[14px] border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 py-3 text-xs text-[var(--text-secondary)]">
              No other {fromBudget?.currency ?? ""} accounts available. Transfers require two
              accounts in the same currency.
            </div>
          ) : (
            <CustomSelect
              id="transfer-to"
              value={effectiveToId}
              onChange={setToBudgetId}
              options={eligibleTargets.map((b) => ({
                value: b.id,
                label: b.name,
                sublabel: b.currency,
              }))}
            />
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label
              htmlFor="transfer-amount"
              className="block text-sm font-medium text-[var(--text-primary)] mb-1.5"
            >
              Amount ({fromBudget?.currency ?? "HKD"})
            </label>
            <input
              id="transfer-amount"
              type="number"
              inputMode="decimal"
              step="any"
              min="0"
              required
              disabled={eligibleTargets.length === 0}
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              placeholder="100"
              className="w-full min-h-[44px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 text-sm tabular-nums text-[var(--text-primary)] placeholder:text-[var(--text-muted)] disabled:opacity-50"
            />
          </div>

          <div>
            <label
              htmlFor="transfer-date"
              className="block text-sm font-medium text-[var(--text-primary)] mb-1.5"
            >
              Date
            </label>
            <input
              id="transfer-date"
              type="date"
              required
              disabled={eligibleTargets.length === 0}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full min-h-[44px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 text-sm text-[var(--text-primary)] disabled:opacity-50"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="transfer-notes"
            className="block text-sm font-medium text-[var(--text-primary)] mb-1.5"
          >
            Notes (optional)
          </label>
          <input
            id="transfer-notes"
            type="text"
            disabled={eligibleTargets.length === 0}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g., Monthly savings top-up"
            className="w-full min-h-[44px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] disabled:opacity-50"
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[var(--border)]">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            disabled={submitting || eligibleTargets.length === 0}
          >
            <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
            <span>{submitting ? "Transferring..." : "Confirm Transfer"}</span>
          </Button>
        </div>
      </form>
    </Modal>
  );
}

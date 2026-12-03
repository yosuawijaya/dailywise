"use client";

import * as React from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { CustomSelect } from "@/components/ui/Select";
import { createMonthlyBudget, updateMonthlyBudget } from "@/lib/db";
import { CURRENCY_LIST, fromMinorUnits, toMinorUnits } from "@/lib/currency";
import type { Budget, CurrencyCode, MonthlyBudget } from "@/types/domain";
import { useToast } from "@/components/providers/AppProviders";

interface MonthlyBudgetModalProps {
  open: boolean;
  onClose: () => void;
  budgets: Budget[];
  defaultPeriod: string;
  defaultCurrency: CurrencyCode;
  editingBudget?: MonthlyBudget | null;
}

export function MonthlyBudgetModal(props: MonthlyBudgetModalProps) {
  if (!props.open) return null;
  return (
    <MonthlyBudgetModalInner
      key={props.editingBudget?.id ?? `new-${props.defaultPeriod}-${props.defaultCurrency}`}
      {...props}
    />
  );
}

function MonthlyBudgetModalInner({
  open,
  onClose,
  budgets,
  defaultPeriod,
  defaultCurrency,
  editingBudget,
}: MonthlyBudgetModalProps) {
  const { showToast } = useToast();
  const isEditing = Boolean(editingBudget);

  const [period, setPeriod] = React.useState(editingBudget?.period ?? defaultPeriod);
  const [currency, setCurrency] = React.useState<CurrencyCode>(
    editingBudget?.currency ?? defaultCurrency
  );
  const [scopeBudgetId, setScopeBudgetId] = React.useState<string>(
    editingBudget?.budgetId ?? "all"
  );
  const [amountInput, setAmountInput] = React.useState(
    editingBudget
      ? String(fromMinorUnits(editingBudget.allocatedAmount, editingBudget.currency))
      : ""
  );
  const [notes, setNotes] = React.useState(editingBudget?.notes ?? "");
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const matchingWallets = React.useMemo(
    () => budgets.filter((b) => b.currency === currency),
    [budgets, currency]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!/^\d{4}-\d{2}$/.test(period)) {
      setError("Please select a valid month (YYYY-MM).");
      return;
    }
    const parsedAmount = Number(amountInput);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError("Allocated budget amount must be greater than zero.");
      return;
    }

    setSubmitting(true);
    try {
      const minorAmount = toMinorUnits(parsedAmount, currency);
      const resolvedBudgetId = scopeBudgetId === "all" ? null : scopeBudgetId;

      if (editingBudget) {
        await updateMonthlyBudget(editingBudget.id, {
          period,
          currency,
          budgetId: resolvedBudgetId,
          allocatedAmount: minorAmount,
          notes: notes.trim() || undefined,
        });
        showToast(`Updated ${period} monthly budget`);
      } else {
        await createMonthlyBudget({
          period,
          currency,
          budgetId: resolvedBudgetId,
          allocatedAmount: minorAmount,
          notes: notes.trim() || undefined,
        });
        showToast(`Created ${period} monthly budget`);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save monthly budget.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? "Edit Monthly Budget" : "New Monthly Budget"}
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
              htmlFor="mb-period"
              className="block text-sm font-medium text-[var(--text-primary)] mb-1.5"
            >
              Budget Period
            </label>
            <input
              id="mb-period"
              type="month"
              required
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="w-full min-h-[44px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 text-sm text-[var(--text-primary)]"
            />
          </div>

          <div>
            <label
              htmlFor="mb-currency"
              className="block text-sm font-medium text-[var(--text-primary)] mb-1.5"
            >
              Currency
            </label>
            <CustomSelect
              id="mb-currency"
              value={currency}
              onChange={(val) => {
                setCurrency(val as CurrencyCode);
                setScopeBudgetId("all");
              }}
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
              htmlFor="mb-amount"
              className="block text-sm font-medium text-[var(--text-primary)] mb-1.5"
            >
              Allocated Amount ({currency})
            </label>
            <input
              id="mb-amount"
              type="number"
              inputMode="decimal"
              step="any"
              min="0"
              required
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              placeholder="2000"
              className="w-full min-h-[44px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 text-sm tabular-nums text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
          </div>

          <div>
            <label
              htmlFor="mb-scope"
              className="block text-sm font-medium text-[var(--text-primary)] mb-1.5"
            >
              Account Scope
            </label>
            <CustomSelect
              id="mb-scope"
              value={scopeBudgetId}
              onChange={setScopeBudgetId}
              options={[
                { value: "all", label: `All ${currency} Accounts` },
                ...matchingWallets.map((b) => ({
                  value: b.id,
                  label: b.name,
                })),
              ]}
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="mb-notes"
            className="block text-sm font-medium text-[var(--text-primary)] mb-1.5"
          >
            Notes (optional)
          </label>
          <input
            id="mb-notes"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g., Holiday travel month"
            className="w-full min-h-[44px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[var(--border)]">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={submitting}>
            {submitting ? "Saving..." : isEditing ? "Save Changes" : "Create Budget"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

"use client";

import * as React from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { CustomSelect } from "@/components/ui/Select";
import { createCategoryLimit, updateCategoryLimit } from "@/lib/db";
import { CURRENCY_LIST, fromMinorUnits, toMinorUnits } from "@/lib/currency";
import { useDailywiseData } from "@/hooks/useDailywiseData";
import type { CategoryLimit, CurrencyCode, TransactionCategory } from "@/types/domain";
import { useToast } from "@/components/providers/AppProviders";

interface CategoryLimitModalProps {
  open: boolean;
  onClose: () => void;
  defaultPeriod: string;
  defaultCurrency: CurrencyCode;
  editingLimit?: CategoryLimit | null;
}

export function CategoryLimitModal(props: CategoryLimitModalProps) {
  if (!props.open) return null;
  return (
    <CategoryLimitModalInner
      key={props.editingLimit?.id ?? `new-${props.defaultPeriod}-${props.defaultCurrency}`}
      {...props}
    />
  );
}

function CategoryLimitModalInner({
  open,
  onClose,
  defaultPeriod,
  defaultCurrency,
  editingLimit,
}: CategoryLimitModalProps) {
  const { showToast } = useToast();
  const { expenseCategories } = useDailywiseData();
  const isEditing = Boolean(editingLimit);

  const [period, setPeriod] = React.useState(editingLimit?.period ?? defaultPeriod);
  const [currency, setCurrency] = React.useState<CurrencyCode>(
    editingLimit?.currency ?? defaultCurrency
  );
  const [category, setCategory] = React.useState<TransactionCategory>(
    editingLimit?.category ?? "Food"
  );
  const [limitInput, setLimitInput] = React.useState(
    editingLimit
      ? String(fromMinorUnits(editingLimit.limitAmount, editingLimit.currency))
      : ""
  );
  const [warningThreshold, setWarningThreshold] = React.useState(
    String(editingLimit?.warningThreshold ?? 80)
  );
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const categoryList = React.useMemo(
    () =>
      expenseCategories.includes(category)
        ? expenseCategories
        : [...expenseCategories, category],
    [expenseCategories, category]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!/^\d{4}-\d{2}$/.test(period)) {
      setError("Please select a valid month (YYYY-MM).");
      return;
    }
    const parsedLimit = Number(limitInput);
    if (!Number.isFinite(parsedLimit) || parsedLimit <= 0) {
      setError("Spending limit must be greater than zero.");
      return;
    }
    const parsedThreshold = Number(warningThreshold);
    if (!Number.isFinite(parsedThreshold) || parsedThreshold < 1 || parsedThreshold > 100) {
      setError("Warning threshold must be between 1% and 100%.");
      return;
    }

    setSubmitting(true);
    try {
      const minorLimit = toMinorUnits(parsedLimit, currency);
      if (editingLimit) {
        await updateCategoryLimit(editingLimit.id, {
          period,
          currency,
          category,
          limitAmount: minorLimit,
          warningThreshold: parsedThreshold,
        });
        showToast(`Updated ${category} limit`);
      } else {
        await createCategoryLimit({
          period,
          currency,
          category,
          limitAmount: minorLimit,
          warningThreshold: parsedThreshold,
        });
        showToast(`Added ${category} spending limit`);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save category limit.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? "Edit Category Limit" : "Add Category Limit"}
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
              htmlFor="cl-period"
              className="block text-sm font-medium text-[var(--text-primary)] mb-1.5"
            >
              Period
            </label>
            <input
              id="cl-period"
              type="month"
              required
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="w-full min-h-[44px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 text-sm text-[var(--text-primary)]"
            />
          </div>

          <div>
            <label
              htmlFor="cl-currency"
              className="block text-sm font-medium text-[var(--text-primary)] mb-1.5"
            >
              Currency
            </label>
            <CustomSelect
              id="cl-currency"
              value={currency}
              onChange={(val) => setCurrency(val as CurrencyCode)}
              options={CURRENCY_LIST.map((c) => ({
                value: c.code,
                label: `${c.code} (${c.symbol})`,
              }))}
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="cl-category"
            className="block text-sm font-medium text-[var(--text-primary)] mb-1.5"
          >
            Category
          </label>
          <CustomSelect
            id="cl-category"
            value={category}
            onChange={(val) => setCategory(val as TransactionCategory)}
            options={categoryList.map((cat) => ({
              value: cat,
              label: cat,
            }))}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label
              htmlFor="cl-amount"
              className="block text-sm font-medium text-[var(--text-primary)] mb-1.5"
            >
              Monthly Limit ({currency})
            </label>
            <input
              id="cl-amount"
              type="number"
              inputMode="decimal"
              step="any"
              min="0"
              required
              value={limitInput}
              onChange={(e) => setLimitInput(e.target.value)}
              placeholder="400"
              className="w-full min-h-[44px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 text-sm tabular-nums text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
          </div>

          <div>
            <label
              htmlFor="cl-threshold"
              className="block text-sm font-medium text-[var(--text-primary)] mb-1.5"
            >
              Warning at (%)
            </label>
            <input
              id="cl-threshold"
              type="number"
              inputMode="numeric"
              min="1"
              max="100"
              required
              value={warningThreshold}
              onChange={(e) => setWarningThreshold(e.target.value)}
              className="w-full min-h-[44px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 text-sm tabular-nums text-[var(--text-primary)]"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[var(--border)]">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={submitting}>
            {submitting ? "Saving..." : isEditing ? "Save Changes" : "Add Limit"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

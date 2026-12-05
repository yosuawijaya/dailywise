"use client";

import * as React from "react";
import { Check } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { CustomSelect } from "@/components/ui/Select";
import { createBudget, updateBudget } from "@/lib/db";
import { CURRENCY_LIST, formatMoney, fromMinorUnits, toMinorUnits } from "@/lib/currency";
import { ALL_WEEKDAYS, WEEKDAY_LABELS, addDaysISO, countActiveDaysInRange, getTodayISO } from "@/lib/date";
import { CARD_THEME_LIST, CARD_THEMES } from "@/lib/cardThemes";
import {
  ACCOUNT_TYPE_OPTIONS,
  type AccountType,
  type Budget,
  type BudgetCardThemeId,
  type CurrencyCode,
  type ReserveMethod,
  type Weekday,
} from "@/types/domain";
import { useToast } from "@/components/providers/AppProviders";
import { cn } from "@/lib/utils";

interface BudgetFormModalProps {
  open: boolean;
  onClose: () => void;
  editingBudget?: Budget | null;
  defaultCurrency?: CurrencyCode;
  defaultReservePercentage?: number;
  onSaved?: (budgetId: string) => void;
}

export function BudgetFormModal(props: BudgetFormModalProps) {
  if (!props.open) return null;
  return (
    <BudgetFormModalInner
      key={props.editingBudget?.id ?? "new"}
      {...props}
    />
  );
}

function BudgetFormModalInner({
  open,
  onClose,
  editingBudget,
  defaultCurrency = "HKD",
  defaultReservePercentage = 10,
  onSaved,
}: BudgetFormModalProps) {
  const { showToast } = useToast();
  const isEditing = Boolean(editingBudget);
  const today = getTodayISO();

  const [name, setName] = React.useState(editingBudget?.name ?? "");
  const [accountType, setAccountType] = React.useState<AccountType>(
    editingBudget?.accountType ?? "cash"
  );
  const [description, setDescription] = React.useState(editingBudget?.description ?? "");
  const [currency, setCurrency] = React.useState<CurrencyCode>(
    editingBudget?.currency ?? defaultCurrency
  );
  const [amountInput, setAmountInput] = React.useState(
    editingBudget
      ? String(fromMinorUnits(editingBudget.totalAmount, editingBudget.currency))
      : ""
  );
  const [startDate, setStartDate] = React.useState(editingBudget?.startDate ?? today);
  const [endDate, setEndDate] = React.useState(editingBudget?.endDate ?? addDaysISO(today, 6));
  const [activeDays, setActiveDays] = React.useState<Weekday[]>(
    editingBudget?.activeDays ?? [1, 2, 3, 4, 5, 6, 0]
  );
  const [reserveMethod, setReserveMethod] = React.useState<ReserveMethod>(
    editingBudget?.reserveMethod ?? "percentage"
  );
  const [reservePct, setReservePct] = React.useState(
    String(editingBudget?.reservePercentage ?? defaultReservePercentage)
  );
  const [reserveFixedInput, setReserveFixedInput] = React.useState(
    editingBudget?.reserveFixedAmount
      ? String(fromMinorUnits(editingBudget.reserveFixedAmount, editingBudget.currency))
      : ""
  );
  const [cardTheme, setCardTheme] = React.useState<BudgetCardThemeId>(
    editingBudget?.cardTheme ?? "obsidian"
  );
  const [isDefault, setIsDefault] = React.useState(Boolean(editingBudget?.isDefault));
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const toggleDay = (day: Weekday) => {
    setActiveDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const plannedActiveDayCount = countActiveDaysInRange(startDate, endDate, activeDays);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Please enter a budget name.");
      return;
    }

    const parsedAmount = Number(amountInput);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError("Initial budget amount must be greater than zero.");
      return;
    }

    if (!startDate || !endDate || endDate < startDate) {
      setError("End date must be on or after the start date.");
      return;
    }

    if (activeDays.length === 0) {
      setError("Select at least one active spending day.");
      return;
    }

    const parsedReserve = Number(reservePct);
    if (
      reserveMethod === "percentage" &&
      (!Number.isFinite(parsedReserve) || parsedReserve < 0 || parsedReserve > 100)
    ) {
      setError("Reserve percentage must be between 0% and 100%.");
      return;
    }

    const parsedFixedReserve = Number(reserveFixedInput || "0");
    if (
      reserveMethod === "fixed" &&
      (!Number.isFinite(parsedFixedReserve) || parsedFixedReserve < 0)
    ) {
      setError("Fixed reserve amount must be zero or greater.");
      return;
    }

    setSubmitting(true);
    try {
      const minorTotal = toMinorUnits(parsedAmount, currency);
      const minorFixedReserve = toMinorUnits(
        reserveMethod === "fixed" ? parsedFixedReserve : 0,
        currency
      );
      if (editingBudget) {
        await updateBudget(editingBudget.id, {
          name: trimmedName,
          accountType,
          description: description.trim(),
          currency,
          totalAmount: minorTotal,
          startDate,
          endDate,
          activeDays,
          reserveMethod,
          reservePercentage: reserveMethod === "percentage" ? parsedReserve : editingBudget.reservePercentage,
          reserveFixedAmount: minorFixedReserve,
          cardTheme,
          isDefault,
        });
        showToast(`Updated "${trimmedName}"`);
        onSaved?.(editingBudget.id);
      } else {
        const created = await createBudget({
          name: trimmedName,
          accountType,
          description: description.trim(),
          currency,
          totalAmount: minorTotal,
          startDate,
          endDate,
          activeDays,
          reserveMethod,
          reservePercentage: reserveMethod === "percentage" ? parsedReserve : defaultReservePercentage,
          reserveFixedAmount: minorFixedReserve,
          cardTheme,
          isDefault,
        });
        showToast(`Created "${trimmedName}"`);
        onSaved?.(created.id);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save budget.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? "Edit Wallet" : "New Wallet"}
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

        {/* Live Mini Card Preview */}
        {(() => {
          const previewTheme = CARD_THEMES[cardTheme] ?? CARD_THEMES.obsidian;
          const parsedPreview = Number(amountInput);
          const previewBalance =
            Number.isFinite(parsedPreview) && parsedPreview > 0
              ? formatMoney(toMinorUnits(parsedPreview, currency), currency)
              : `${currency} 0`;
          const accountLabel =
            ACCOUNT_TYPE_OPTIONS.find((opt) => opt.value === accountType)?.label ?? "Account";
          return (
            <div
              style={{
                backgroundColor: previewTheme.swatch,
                backgroundImage: `${previewTheme.sheen}, ${previewTheme.background}`,
                borderColor: previewTheme.borderColor,
              }}
              className="rounded-[20px] border p-4 text-white flex items-center justify-between gap-3 shadow-[0_12px_28px_-12px_rgba(0,0,0,0.65)]"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-display text-base font-bold truncate">
                    {name.trim() || "New Wallet Card"}
                  </span>
                  <span className="shrink-0 rounded-[5px] bg-white/15 px-1.5 py-0.5 text-[10px] font-bold">
                    {currency}
                  </span>
                </div>
                <p className="mt-0.5 text-[10px] uppercase tracking-[0.12em] text-white/65">
                  {accountLabel} · {previewTheme.label}
                </p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-[10px] uppercase tracking-[0.1em] text-white/65">Initial</p>
                <p className="font-display text-lg font-bold tabular-nums text-[#C0EF00]">
                  {previewBalance}
                </p>
              </div>
            </div>
          );
        })()}

        {/* Hero Big-Number Initial Amount */}
        <div className="rounded-[20px] bg-[#161618] border border-[var(--border)] px-4 py-3.5">
          <div className="flex items-center justify-between gap-2 mb-1">
            <label htmlFor="budget-amount" className="text-xs font-medium text-[var(--text-secondary)]">
              Initial Balance
            </label>
            <span className="rounded-full bg-[var(--surface-subtle)] px-2.5 py-0.5 text-[11px] font-bold text-white">
              {currency}
            </span>
          </div>
          <input
            id="budget-amount"
            type="number"
            inputMode="decimal"
            step="any"
            min="0"
            required
            value={amountInput}
            onChange={(e) => setAmountInput(e.target.value)}
            placeholder="0.00"
            className="w-full !bg-transparent !border-0 !p-0 !shadow-none text-3xl metric-value text-white placeholder:text-white/25 focus:!ring-0"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label htmlFor="budget-name" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
              Wallet Name
            </label>
            <input
              id="budget-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Main Bank, Daily Cash"
              className="w-full min-h-[44px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
          </div>

          <div>
            <label htmlFor="budget-currency" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
              Currency
            </label>
            <CustomSelect
              id="budget-currency"
              value={currency}
              onChange={(val) => setCurrency(val as CurrencyCode)}
              options={CURRENCY_LIST.map((c) => ({
                value: c.code,
                label: `${c.code} (${c.symbol})`,
                sublabel: c.name,
              }))}
            />
          </div>
        </div>

        <div>
          <label htmlFor="budget-account-type" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
            Account Type
          </label>
          <CustomSelect
            id="budget-account-type"
            value={accountType}
            onChange={(val) => setAccountType(val as AccountType)}
            options={ACCOUNT_TYPE_OPTIONS.map((opt) => ({
              value: opt.value,
              label: opt.label,
            }))}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label htmlFor="budget-start" className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">
              Start Date
            </label>
            <input
              id="budget-start"
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full min-h-[44px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 text-sm text-[var(--text-primary)]"
            />
          </div>

          <div>
            <label htmlFor="budget-end" className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">
              End Date
            </label>
            <input
              id="budget-end"
              type="date"
              required
              min={startDate}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full min-h-[44px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 text-sm text-[var(--text-primary)]"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-sm font-medium text-[var(--text-primary)]">
              Active Spending Days
            </span>
            <span className="text-xs font-medium text-[var(--text-secondary)] tabular-nums">
              {plannedActiveDayCount} {plannedActiveDayCount === 1 ? "day" : "days"} in period
            </span>
          </div>
          <div className="grid grid-cols-4 sm:grid-cols-7 gap-2" role="group" aria-label="Active spending days">
            {ALL_WEEKDAYS.map((day) => {
              const selected = activeDays.includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => toggleDay(day)}
                  className={cn(
                    "min-h-[44px] rounded-full text-xs font-bold border transition-all",
                    selected
                      ? "bg-[#C0EF00] text-[#161618] border-transparent"
                      : "bg-[var(--surface-subtle)] text-[var(--text-secondary)] border-[var(--border-strong)] hover:text-white"
                  )}
                >
                  {WEEKDAY_LABELS[day].short}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="budget-reserve"
              className="text-sm font-medium text-[var(--text-primary)]"
            >
              Emergency Reserve
            </label>
            <div className="inline-flex rounded-full bg-[var(--surface-subtle)] p-1 border border-[var(--border)]">
              {(
                [
                  { value: "percentage", label: "Percentage (%)" },
                  { value: "fixed", label: `Fixed (${currency})` },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setReserveMethod(opt.value)}
                  className={cn(
                    "min-h-[40px] rounded-full px-3 text-xs font-bold transition-all",
                    reserveMethod === opt.value
                      ? "bg-[#C0EF00] text-[#161618]"
                      : "text-[var(--text-secondary)] hover:text-white"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {reserveMethod === "percentage" ? (
            <>
              <div className="flex flex-wrap gap-1.5">
                {[0, 5, 10, 15, 20].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setReservePct(String(preset))}
                    className={cn(
                      "min-h-[44px] px-3.5 py-1 rounded-full text-xs font-bold border transition-all",
                      Number(reservePct) === preset
                        ? "bg-[var(--accent-soft)] text-[var(--accent-text)] border-[var(--accent)]"
                        : "bg-[var(--surface-subtle)] text-[var(--text-secondary)] border-[var(--border)] hover:text-white"
                    )}
                  >
                    {preset}%
                  </button>
                ))}
              </div>
              <input
                id="budget-reserve"
                type="number"
                inputMode="decimal"
                min="0"
                max="100"
                step="1"
                value={reservePct}
                onChange={(e) => setReservePct(e.target.value)}
                className="w-full min-h-[44px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 text-sm tabular-nums text-[var(--text-primary)]"
              />
            </>
          ) : (
            <input
              id="budget-reserve"
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={reserveFixedInput}
              onChange={(e) => setReserveFixedInput(e.target.value)}
              placeholder="150"
              className="w-full min-h-[44px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 text-sm tabular-nums text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
          )}
        </div>

        <div>
          <label htmlFor="budget-desc" className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">
            Description (optional)
          </label>
          <input
            id="budget-desc"
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional note about what this budget covers"
            className="w-full min-h-[44px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
          />
        </div>

        <div>
          <span className="block text-sm font-medium text-[var(--text-primary)] mb-2">
            Card Background
          </span>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5" role="radiogroup" aria-label="Wallet card background">
            {CARD_THEME_LIST.map((theme) => {
              const selected = cardTheme === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={theme.label}
                  title={theme.label}
                  onClick={() => setCardTheme(theme.id)}
                  style={{
                    background: theme.backgroundImage
                      ? `linear-gradient(180deg, rgba(15,18,24,0.28), rgba(15,18,24,0.52)), url(${theme.backgroundImage}) center / cover`
                      : theme.background,
                  }}
                  className={cn(
                    "inline-flex h-12 w-full items-center justify-center rounded-[12px] text-white transition-transform",
                    selected
                      ? "ring-2 ring-[#C0EF00] ring-offset-2 ring-offset-[var(--surface)] scale-[1.03]"
                      : "opacity-85 hover:opacity-100"
                  )}
                >
                  {selected && <Check className="h-4 w-4 drop-shadow" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        </div>

        <label className="flex items-center gap-2.5 text-sm text-[var(--text-primary)] pt-1">
          <input
            type="checkbox"
            checked={isDefault}
            onChange={(e) => setIsDefault(e.target.checked)}
            className="h-4.5 w-4.5 rounded border-[var(--border-strong)] accent-[var(--accent-text)]"
          />
          <span>Set as default budget on Overview</span>
        </label>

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

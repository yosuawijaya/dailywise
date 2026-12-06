"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, Download, Sparkles } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { calculateMonthlyRecap } from "@/features/calculations/engine";
import { formatMoney } from "@/lib/currency";
import { formatShortDate } from "@/lib/date";
import { cn } from "@/lib/utils";
import type { Budget, NumberFormatPreference, SavingsGoal, Transaction } from "@/types/domain";

interface MonthlyWrappedModalProps {
  open: boolean;
  onClose: () => void;
  budget: Budget;
  transactions: Transaction[];
  savingsGoals: SavingsGoal[];
  fmtPref: { numberFormat: NumberFormatPreference; showDecimals: boolean };
}

function formatMonthTitle(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  if (!y || !m) return ym;
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function MonthlyWrappedModal({
  open,
  onClose,
  budget,
  transactions,
  savingsGoals,
  fmtPref,
}: MonthlyWrappedModalProps) {
  const availableMonths = React.useMemo(() => {
    const set = new Set<string>();
    for (const tx of transactions) {
      if (tx.budgetId === budget.id && tx.date.length >= 7) {
        set.add(tx.date.slice(0, 7));
      }
    }
    const list = Array.from(set).sort((a, b) => b.localeCompare(a));
    if (list.length === 0) {
      const now = new Date();
      list.push(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`);
    }
    return list;
  }, [transactions, budget.id]);

  const [selectedMonth, setSelectedMonth] = React.useState(availableMonths[0] ?? "");
  const [slide, setSlide] = React.useState(0);
  const [includeAccountName, setIncludeAccountName] = React.useState(false);

  const effectiveMonth = availableMonths.includes(selectedMonth)
    ? selectedMonth
    : availableMonths[0];

  const recap = React.useMemo(
    () => calculateMonthlyRecap(effectiveMonth, budget, transactions, savingsGoals),
    [effectiveMonth, budget, transactions, savingsGoals]
  );

  const fmt = (minor: number) => formatMoney(minor, budget.currency, fmtPref);
  const monthLabel = formatMonthTitle(effectiveMonth);

  const handleDownloadPng = () => {
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Deep charcoal canvas
    ctx.fillStyle = "#161618";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Lavender Indigo top hero block
    const grad = ctx.createLinearGradient(0, 0, 1080, 620);
    grad.addColorStop(0, "#9F74FA");
    grad.addColorStop(0.6, "#935FF0");
    grad.addColorStop(1, "#7E48E4");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(64, 64, 952, 540, 44);
    ctx.fill();

    // Header brand text
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.font = "600 30px sans-serif";
    ctx.fillText(`DAILYWISE WRAPPED · ${monthLabel.toUpperCase()}`, 112, 142);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "700 52px sans-serif";
    ctx.fillText(includeAccountName ? budget.name : "Monthly Recap", 112, 214);

    // Net Saved hero figure
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    ctx.font = "600 28px sans-serif";
    ctx.fillText("NET CASH FLOW", 112, 315);

    ctx.fillStyle = "#C0EF00";
    ctx.font = "700 84px sans-serif";
    const netText = `${recap.netSaved >= 0 ? "+" : "-"}${fmt(Math.abs(recap.netSaved))}`;
    ctx.fillText(netText, 112, 408);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "600 30px sans-serif";
    const rateLine =
      recap.savingsRatePct !== null
        ? `Savings rate: ${recap.savingsRatePct}% · ${recap.activeDaysCount} active days`
        : `${recap.transactionCount} transactions across ${recap.activeDaysCount} active days`;
    ctx.fillText(rateLine, 112, 488);

    // Bottom 2x2 stat cards
    const cards = [
      { label: "TOTAL INCOME", value: `+${fmt(recap.totalIncome)}`, accent: "#4ADE80" },
      { label: "TOTAL SPENT", value: `-${fmt(recap.totalExpenses)}`, accent: "#FFFFFF" },
      {
        label: "TOP CATEGORY",
        value: recap.topCategory
          ? `${recap.topCategory.name} (${recap.topCategory.sharePct}%)`
          : "No spend",
        accent: "#C2A3FF",
      },
      {
        label: "BIGGEST EXPENSE",
        value: recap.biggestExpense ? fmt(recap.biggestExpense.amount) : "None",
        accent: "#C0EF00",
      },
    ];

    cards.forEach((c, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = 64 + col * 492;
      const y = 648 + row * 280;
      ctx.fillStyle = "#1E1E22";
      ctx.beginPath();
      ctx.roundRect(x, y, 460, 248, 36);
      ctx.fill();
      ctx.strokeStyle = "#2C2C34";
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = "#BCBCBC";
      ctx.font = "600 24px sans-serif";
      ctx.fillText(c.label, x + 36, y + 72);

      ctx.fillStyle = c.accent;
      ctx.font = "700 44px sans-serif";
      ctx.fillText(c.value.slice(0, 20), x + 36, y + 162);
    });

    ctx.fillStyle = "#8E8E96";
    ctx.font = "600 24px sans-serif";
    ctx.fillText("Generated locally with Dailywise · Private & offline-first", 64, 1280);

    const link = document.createElement("a");
    link.download = `dailywise-wrapped-${effectiveMonth}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Monthly Wrapped"
      description={`${budget.name} · ${monthLabel}`}
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-5">
        {/* Month Selector Pills */}
        {availableMonths.length > 1 && (
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
            {availableMonths.slice(0, 6).map((ym) => (
              <button
                key={ym}
                type="button"
                onClick={() => {
                  setSelectedMonth(ym);
                  setSlide(0);
                }}
                className={cn(
                  "min-h-[40px] shrink-0 rounded-full px-3.5 text-xs font-bold border transition-all",
                  effectiveMonth === ym
                    ? "bg-[#C0EF00] text-[#161618] border-transparent"
                    : "bg-[var(--surface-subtle)] text-[var(--text-secondary)] border-[var(--border)] hover:text-white"
                )}
              >
                {formatMonthTitle(ym)}
              </button>
            ))}
          </div>
        )}

        {/* Slide Progress Bars */}
        <div className="grid grid-cols-3 gap-2" aria-label="Recap slide progress">
          {[0, 1, 2].map((idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setSlide(idx)}
              aria-label={`View slide ${idx + 1}`}
              className="py-2"
            >
              <span
                className={cn(
                  "block h-1.5 w-full rounded-full transition-colors",
                  idx <= slide ? "bg-[#C0EF00]" : "bg-white/15"
                )}
              />
            </button>
          ))}
        </div>

        {/* Slide Content */}
        {slide === 0 && (
          <div
            className="relative overflow-hidden rounded-[24px] p-6 text-white space-y-5"
            style={{ background: "var(--brand-violet-gradient)" }}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{ background: "var(--brand-glass-shine)" }}
            />
            <div className="relative z-10 space-y-4">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#161618]/35 px-3 py-1 text-xs font-bold text-[#C0EF00]">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                {monthLabel}
              </span>
              <div>
                <p className="text-xs font-medium text-white/80">Net Cash Flow</p>
                <p className="mt-1 text-3xl sm:text-4xl metric-value text-[#C0EF00]">
                  {recap.netSaved >= 0 ? "+" : "-"}
                  {fmt(Math.abs(recap.netSaved))}
                </p>
                {recap.savingsRatePct !== null && (
                  <p className="mt-1 text-xs font-semibold text-white/85">
                    Savings rate: {recap.savingsRatePct}% of income
                  </p>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3 pt-3 border-t border-white/25">
                <div>
                  <p className="text-[11px] text-white/75">Income</p>
                  <p className="text-lg metric-value text-white">+{fmt(recap.totalIncome)}</p>
                </div>
                <div>
                  <p className="text-[11px] text-white/75">Spent</p>
                  <p className="text-lg metric-value text-white">-{fmt(recap.totalExpenses)}</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {slide === 1 && (
          <div className="rounded-[24px] border border-[var(--border)] bg-[#161618] p-6 space-y-5">
            <div>
              <p className="text-xs font-semibold text-[var(--text-secondary)]">
                Top Spending Category
              </p>
              {recap.topCategory ? (
                <div className="mt-2 flex items-baseline justify-between gap-2">
                  <p className="font-display text-2xl font-bold text-white">
                    {recap.topCategory.name}
                  </p>
                  <span className="rounded-full bg-[#C0EF00] px-2.5 py-0.5 text-xs font-bold text-[#161618]">
                    {recap.topCategory.sharePct}% of spend
                  </span>
                </div>
              ) : (
                <p className="mt-2 text-sm text-[var(--text-muted)]">No expenses recorded in {monthLabel}.</p>
              )}
              {recap.topCategory && (
                <p className="mt-1 text-xl metric-value text-[#C2A3FF]">
                  {fmt(recap.topCategory.amount)}
                </p>
              )}
            </div>

            <div className="pt-4 border-t border-[var(--border)]">
              <p className="text-xs font-semibold text-[var(--text-secondary)]">
                Biggest Single Expense
              </p>
              {recap.biggestExpense ? (
                <div className="mt-2 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-base font-bold text-white truncate">
                      {recap.biggestExpense.description}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {recap.biggestExpense.category} · {formatShortDate(recap.biggestExpense.date)}
                    </p>
                  </div>
                  <p className="text-lg metric-value text-white shrink-0">
                    -{fmt(recap.biggestExpense.amount)}
                  </p>
                </div>
              ) : (
                <p className="mt-2 text-sm text-[var(--text-muted)]">No expenses this month.</p>
              )}
            </div>
          </div>
        )}

        {slide === 2 && (
          <div className="rounded-[24px] border border-[#935FF0]/40 bg-[#161618] p-6 space-y-4 text-center">
            <p className="text-xs font-bold uppercase tracking-wider text-[#C2A3FF]">
              {monthLabel} Summary Card
            </p>
            <p className="font-display text-2xl font-bold text-white">
              {recap.transactionCount} transactions across {recap.activeDaysCount} active days
            </p>
            <p className="text-sm text-[var(--text-secondary)]">
              {recap.completedGoalsCount > 0
                ? `${recap.completedGoalsCount} savings ${recap.completedGoalsCount === 1 ? "goal" : "goals"} completed in ${budget.currency}.`
                : `Download a clean dark-mode PNG recap card built strictly from your local data.`}
            </p>
            <div className="pt-1 flex items-center justify-center">
              <label className="inline-flex items-center gap-2 min-h-[44px] text-xs font-medium text-[var(--text-secondary)]">
                <input
                  type="checkbox"
                  checked={includeAccountName}
                  onChange={(e) => setIncludeAccountName(e.target.checked)}
                  className="h-4 w-4 rounded border-[var(--border-strong)] accent-[#C0EF00]"
                />
                <span>Include account name on shared image</span>
              </label>
            </div>
            <div className="pt-1">
              <Button variant="primary" onClick={handleDownloadPng} className="w-full">
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Download Recap PNG</span>
              </Button>
            </div>
          </div>
        )}

        {/* Slide Controls */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border)]">
          <Button
            variant="secondary"
            size="sm"
            disabled={slide === 0}
            onClick={() => setSlide((s) => Math.max(0, s - 1))}
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back</span>
          </Button>
          {slide < 2 ? (
            <Button
              variant="primary"
              size="sm"
              onClick={() => setSlide((s) => Math.min(2, s + 1))}
            >
              <span>Next</span>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          ) : (
            <Button variant="secondary" size="sm" onClick={onClose}>
              Done
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}

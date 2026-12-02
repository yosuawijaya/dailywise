"use client";

import * as React from "react";
import { AlertTriangle } from "lucide-react";
import type { Budget, BudgetCalculation, NumberFormatPreference } from "@/types/domain";
import { formatMoney } from "@/lib/currency";
import { formatShortDate } from "@/lib/date";
import { resolveCardTheme } from "@/lib/cardThemes";
import { cn } from "@/lib/utils";

export interface WalletCardProps {
  budget: Budget;
  calc: BudgetCalculation;
  themeIndex?: number;
  variant?: "stack" | "detail";
  isFront?: boolean;
  fmtPref: { numberFormat: NumberFormatPreference; showDecimals: boolean };
  className?: string;
}

export function WalletCard({
  budget,
  calc,
  themeIndex,
  variant = "stack",
  isFront = true,
  fmtPref,
  className,
}: WalletCardProps) {
  const theme = resolveCardTheme(budget, themeIndex);
  const spentPct = Math.min(100, Math.max(0, calc.utilizationPercentage));

  return (
    <div
      style={{
        backgroundColor: theme.swatch,
        backgroundImage: theme.backgroundImage
          ? `linear-gradient(180deg, rgba(10,12,18,0.62) 0%, rgba(10,12,18,0.26) 44%, rgba(10,12,18,0.88) 100%), url(${theme.backgroundImage})`
          : theme.background,
        backgroundSize: "cover",
        backgroundPosition: "center",
        borderColor: theme.borderColor,
        boxShadow: isFront
          ? "inset 0 1px 0 rgba(255,255,255,0.22), 0 16px 36px -16px rgba(23,25,30,0.4)"
          : "inset 0 1px 0 rgba(255,255,255,0.16), 0 -2px 14px rgba(23,25,30,0.14)",
      }}
      className={cn(
        "relative w-full overflow-hidden rounded-[22px] sm:rounded-[24px] border text-white text-left select-none flex flex-col justify-between",
        variant === "detail"
          ? "p-5 sm:p-6 min-h-[196px] sm:min-h-[214px] gap-6"
          : "p-5 sm:p-6 min-h-[216px] sm:min-h-[232px] gap-7",
        className
      )}
    >
      {/* Top strip: always readable even when tucked in the Apple Wallet stack */}
      <div className="relative z-10 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-[17px] sm:text-lg font-bold tracking-tight text-white truncate drop-shadow-[0_1px_2px_rgba(0,0,0,0.4)]">
              {budget.name}
            </span>
            <span className="shrink-0 rounded-[7px] bg-black/35 border border-white/15 backdrop-blur-[4px] px-2 py-0.5 text-[11px] font-semibold tracking-wide text-white/95">
              {budget.currency}
            </span>
          </div>
          <p className="mt-1 text-xs text-white/80 truncate">
            {formatShortDate(budget.startDate)} to {formatShortDate(budget.endDate)}
          </p>
        </div>

        <span className="shrink-0 inline-flex items-center gap-1 rounded-[10px] bg-black/35 border border-white/15 backdrop-blur-[4px] px-2.5 py-1 text-xs font-semibold tabular-nums text-white">
          <span>
            {formatMoney(calc.safeDailyBudget, budget.currency, {
              numberFormat: fmtPref.numberFormat,
              showDecimals: false,
            })}
          </span>
          <span className="text-white/75 font-medium">/ day</span>
        </span>
      </div>

      {/* Bottom: Available Balance + clean utilization bar with generous breathing room */}
      <div className="relative z-10 space-y-3">
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-white/75">
              Available Balance
            </p>
            <p className="mt-0.5 text-[30px] sm:text-[36px] leading-tight font-bold tracking-tight tabular-nums text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.4)] truncate">
              {formatMoney(calc.currentBalance, budget.currency, fmtPref)}
            </p>
          </div>

          {calc.scenarios.high.isOverBudget && (
            <span className="shrink-0 inline-flex items-center gap-1 rounded-[10px] bg-[#B23339]/90 px-2.5 py-1 text-xs font-semibold text-white">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Over</span>
            </span>
          )}
        </div>

        <div
          className="h-1.5 w-full overflow-hidden rounded-full bg-white/25"
          role="progressbar"
          aria-label={`${budget.name} budget usage`}
          aria-valuenow={spentPct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{ width: `${spentPct}%`, backgroundColor: theme.progressFill }}
          />
        </div>
      </div>
    </div>
  );
}

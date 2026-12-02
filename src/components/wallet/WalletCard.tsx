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
          ? `linear-gradient(180deg, rgba(12,15,20,0.62) 0%, rgba(12,15,20,0.34) 46%, rgba(12,15,20,0.82) 100%), url(${theme.backgroundImage})`
          : theme.background,
        backgroundSize: "cover",
        backgroundPosition: "center",
        borderColor: theme.borderColor,
        boxShadow: isFront
          ? "inset 0 1px 0 rgba(255,255,255,0.22), 0 18px 38px -16px rgba(23,25,30,0.42)"
          : "inset 0 1px 0 rgba(255,255,255,0.18), 0 -2px 14px rgba(23,25,30,0.14)",
      }}
      className={cn(
        "relative w-full overflow-hidden rounded-[24px] border text-white text-left select-none",
        variant === "detail"
          ? "p-6 sm:p-7 min-h-[208px] sm:min-h-[224px]"
          : "p-5 sm:p-6 min-h-[214px] sm:min-h-[232px]",
        className
      )}
    >
      <div className="relative z-10 flex flex-col justify-between h-full gap-7">
        {/* Top strip: always visible even when tucked in the Apple Wallet stack */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-base sm:text-lg font-bold tracking-tight text-white truncate drop-shadow-[0_1px_2px_rgba(0,0,0,0.35)]">
                {budget.name}
              </span>
              <span className="shrink-0 rounded-[7px] bg-black/30 backdrop-blur-[4px] px-2 py-0.5 text-[11px] font-semibold tracking-wide text-white/95">
                {budget.currency}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-white/80 truncate">
              {formatShortDate(budget.startDate)} to {formatShortDate(budget.endDate)}
            </p>
          </div>

          <div className="shrink-0 text-right">
            <span className="inline-flex items-center gap-1 rounded-[10px] bg-black/30 backdrop-blur-[4px] px-2.5 py-1 text-xs font-semibold tabular-nums text-white">
              <span>
                {formatMoney(calc.safeDailyBudget, budget.currency, {
                  numberFormat: fmtPref.numberFormat,
                  showDecimals: false,
                })}
              </span>
              <span className="text-white/80 font-medium">/ day</span>
            </span>
          </div>
        </div>

        {/* Bottom: Available Balance + subtle utilization line */}
        <div className="space-y-3.5">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-white/80">
                Available Balance
              </p>
              <p className="mt-0.5 text-3xl sm:text-4xl font-bold tracking-tight tabular-nums text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.35)]">
                {formatMoney(calc.currentBalance, budget.currency, fmtPref)}
              </p>
            </div>

            {calc.scenarios.high.isOverBudget && (
              <span className="inline-flex items-center gap-1 rounded-[10px] bg-[#B23339]/90 px-2.5 py-1 text-xs font-semibold text-white">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Over</span>
              </span>
            )}
          </div>

          <div
            className="h-1 w-full overflow-hidden rounded-full"
            style={{ backgroundColor: theme.progressTrack }}
            role="progressbar"
            aria-label={`${budget.name} budget usage`}
            aria-valuenow={spentPct}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-full transition-all duration-300"
              style={{ width: `${spentPct}%`, backgroundColor: theme.progressFill }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

"use client";

import * as React from "react";
import { AlertTriangle } from "lucide-react";
import {
  ACCOUNT_TYPE_OPTIONS,
  type Budget,
  type BudgetCalculation,
  type NumberFormatPreference,
} from "@/types/domain";
import { formatMoney } from "@/lib/currency";
import { formatShortDate } from "@/lib/date";
import { getDecorativeCardSuffix, resolveCardTheme } from "@/lib/cardThemes";
import { cn } from "@/lib/utils";

export interface WalletCardProps {
  budget: Budget;
  calc: BudgetCalculation;
  themeIndex?: number;
  variant?: "stack" | "detail";
  isFront?: boolean;
  hideBalances?: boolean;
  fmtPref: { numberFormat: NumberFormatPreference; showDecimals: boolean };
  className?: string;
}

function EmvChip({ tone }: { tone: "silver" | "gold" }) {
  const fill =
    tone === "gold"
      ? "linear-gradient(135deg, #E6CFA3 0%, #C2A46E 52%, #DEC392 100%)"
      : "linear-gradient(135deg, #DFE4EC 0%, #AEB6C4 52%, #D4DAE4 100%)";

  return (
    <div
      aria-hidden="true"
      style={{ background: fill }}
      className="relative h-[26px] w-[36px] sm:h-[30px] sm:w-[42px] shrink-0 rounded-[6px] border border-black/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.55),0_1px_2px_rgba(0,0,0,0.35)] overflow-hidden"
    >
      {/* Subtle etched EMV contact pad geometry */}
      <span className="absolute inset-y-0 left-[32%] w-px bg-black/22" />
      <span className="absolute inset-y-0 right-[32%] w-px bg-black/22" />
      <span className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-px bg-black/22" />
      <span className="absolute left-[32%] right-[32%] top-[24%] bottom-[24%] rounded-[2px] border border-black/20" />
    </div>
  );
}

function ContactlessSymbol() {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className="h-4 w-4 sm:h-4.5 sm:w-4.5 text-white/60 shrink-0"
    >
      <path
        d="M6.2 13.2a4.6 4.6 0 0 0 0-6.4M9.1 15a7.2 7.2 0 0 0 0-10M12 16.8a9.8 9.8 0 0 0 0-13.6"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function WalletCard({
  budget,
  calc,
  themeIndex,
  isFront = true,
  hideBalances = false,
  fmtPref,
  className,
}: WalletCardProps) {
  const theme = resolveCardTheme(budget, themeIndex);
  const spentPct = Math.min(100, Math.max(0, calc.utilizationPercentage));
  const suffix = getDecorativeCardSuffix(budget.id);
  const accountTypeLabel =
    (budget.accountType
      ? ACCOUNT_TYPE_OPTIONS.find((opt) => opt.value === budget.accountType)?.label
      : undefined) ?? "Personal Account";

  return (
    <div
      style={{
        backgroundColor: theme.swatch,
        backgroundImage: `${theme.sheen}, repeating-linear-gradient(115deg, rgba(255,255,255,0.016) 0px, rgba(255,255,255,0.016) 1px, transparent 1px, transparent 5px), ${theme.background}`,
        borderColor: theme.borderColor,
        boxShadow: isFront
          ? "inset 0 1px 0 rgba(255,255,255,0.22), inset 0 -1px 0 rgba(0,0,0,0.55), 0 18px 36px -14px rgba(0,0,0,0.78)"
          : "inset 0 1px 0 rgba(255,255,255,0.16), 0 -4px 14px rgba(0,0,0,0.45)",
      }}
      className={cn(
        "relative w-full aspect-[1.586/1] overflow-hidden rounded-[18px] sm:rounded-[20px] border text-white text-left select-none p-4 sm:p-5 flex flex-col justify-between",
        className
      )}
    >
      {/* Top Row: Account Title + Type (visible when stacked) & Safe Daily Pill + Contactless */}
      <div className="relative z-10 flex items-start justify-between gap-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-[15px] sm:text-[17px] font-semibold tracking-tight text-white truncate">
              {budget.name}
            </span>
            <span className="shrink-0 rounded-[5px] bg-white/10 border border-white/15 px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-white/90">
              {budget.currency}
            </span>
          </div>
          <p className="mt-0.5 text-[10px] sm:text-[11px] uppercase tracking-[0.12em] text-white/60 truncate">
            {accountTypeLabel}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span
            aria-label={hideBalances ? "Daily allowance hidden" : undefined}
            className="inline-flex items-center gap-1 rounded-full bg-black/35 border border-white/15 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[var(--lime-text)]"
          >
            <span>
              {hideBalances
                ? "••••"
                : formatMoney(calc.safeDailyBudget, budget.currency, {
                    numberFormat: fmtPref.numberFormat,
                    showDecimals: false,
                  })}
            </span>
            <span className="text-white/65 font-normal">/d</span>
          </span>
        </div>
      </div>

      {/* Middle Row: Realistic Metallic EMV Chip + Contactless + Available Balance */}
      <div className="relative z-10 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 shrink-0">
          <EmvChip tone={theme.chipTone} />
          <ContactlessSymbol />
        </div>

        <div className="min-w-0 text-right">
          <p className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-[0.14em] text-white/60">
            Available Balance
          </p>
          <p
            aria-label={hideBalances ? "Available balance hidden" : undefined}
            className="text-lg sm:text-[22px] leading-tight font-bold tracking-tight tabular-nums text-white truncate"
          >
            {hideBalances ? `${budget.currency} ••••••` : formatMoney(calc.currentBalance, budget.currency, fmtPref)}
          </p>
        </div>
      </div>

      {/* Bottom Row: Decorative Masked Digits + Account Holder / Period + Subtle Utilization */}
      <div className="relative z-10 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p
            aria-label={`Account ending in ${suffix}`}
            className="text-xs sm:text-sm font-medium tracking-[0.2em] tabular-nums text-white/80"
          >
            •••• •••• •••• {suffix}
          </p>
          {calc.scenarios.high.isOverBudget && (
            <span className="shrink-0 inline-flex items-center gap-1 rounded-[6px] bg-[#C44247]/90 px-2 py-0.5 text-[10px] font-semibold text-white">
              <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>Over</span>
            </span>
          )}
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 flex items-center gap-3 text-[10px] sm:text-[11px] uppercase tracking-[0.1em] text-white/70 truncate">
            <span className="font-semibold text-white/90 truncate">{budget.name}</span>
            <span className="text-white/45 shrink-0">·</span>
            <span className="tabular-nums text-white/65 shrink-0">
              {formatShortDate(budget.startDate)} to {formatShortDate(budget.endDate)}
            </span>
          </div>

          {/* Subtle non-affiliated geometric dual-ring wallet mark */}
          <div className="flex items-center shrink-0" aria-hidden="true">
            <span className="h-4 w-4 sm:h-4.5 sm:w-4.5 rounded-full bg-white/22 border border-white/25" />
            <span className="-ml-1.5 h-4 w-4 sm:h-4.5 sm:w-4.5 rounded-full bg-white/12 border border-white/25" />
          </div>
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
            className="h-full rounded-full transition-all duration-300"
            style={{ width: `${spentPct}%`, backgroundColor: theme.progressFill }}
          />
        </div>
      </div>
    </div>
  );
}

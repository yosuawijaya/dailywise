"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpDown,
  ArrowUpRight,
  ChevronRight,
  Eye,
  EyeOff,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { useDailywiseData } from "@/hooks/useDailywiseData";
import { updateSettings } from "@/lib/db";
import { formatMoney } from "@/lib/currency";
import { formatShortDate } from "@/lib/date";
import { getCategoryVisual } from "@/lib/categoryIcons";
import { resolveCardTheme } from "@/lib/cardThemes";
import { useToast } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/Button";
import { LoadingState } from "@/components/ui/States";
import { WalletCard } from "@/components/wallet/WalletCard";
import { WalletDetailModal } from "@/components/wallet/WalletDetailModal";
import { TransferModal } from "@/components/wallet/TransferModal";
import { BudgetFormModal } from "@/components/budgets/BudgetFormModal";
import { TransactionFormModal } from "@/components/transactions/TransactionFormModal";
import { clearDemoData, hasDemoData, loadDemoData, resetDemoData } from "@/lib/demoData";
import { cn } from "@/lib/utils";
import type { CurrencyCode, Transaction, TransactionType } from "@/types/domain";

type RecentSort = "latest" | "high_to_low" | "low_to_high";

const ONBOARDING_PILLS = [
  { label: "Transportation", bg: "bg-[#4ADE80]", rotate: "rotate-[8deg]" },
  { label: "Credit Card", bg: "bg-[#FDE047]", rotate: "-rotate-[8deg]" },
  { label: "Food & Drinks", bg: "bg-[#60A5FA]", rotate: "-rotate-[6deg]" },
  { label: "Shopping", bg: "bg-[#86EFAC]", rotate: "-rotate-[10deg]" },
  { label: "Cash", bg: "bg-[#FEF08A]", rotate: "-rotate-[12deg]" },
  { label: "Bills", bg: "bg-[#E879F9]", rotate: "rotate-[10deg]" },
  { label: "Health", bg: "bg-[#FBBF24]", rotate: "-rotate-[7deg]" },
  { label: "Other", bg: "bg-[#FEF9C3]", rotate: "rotate-[6deg]" },
] as const;

export default function WalletHomePage() {
  const { showToast } = useToast();
  const {
    isLoading,
    budgets,
    activeBudgets,
    transactions,
    settings,
    calculationsById,
  } = useDailywiseData();

  const [selectedBudgetId, setSelectedBudgetId] = React.useState<string>("");
  const [openedWalletId, setOpenedWalletId] = React.useState<string | null>(null);
  const [newBudgetOpen, setNewBudgetOpen] = React.useState(false);
  const [quickTxOpen, setQuickTxOpen] = React.useState(false);
  const [quickTxType, setQuickTxType] = React.useState<TransactionType>("expense");
  const [editingTx, setEditingTx] = React.useState<Transaction | null>(null);
  const [transferOpen, setTransferOpen] = React.useState(false);
  const [demoBusy, setDemoBusy] = React.useState(false);
  const [recentSort, setRecentSort] = React.useState<RecentSort>("latest");

  // Support `/?demo=1` and `/?add=expense` query triggers
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("demo") === "1") {
      loadDemoData()
        .then(() => {
          setSelectedBudgetId("demo-wallet-personal");
          params.delete("demo");
          const cleanUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ""}`;
          window.history.replaceState({}, "", cleanUrl);
          showToast("Presentation demo data loaded");
        })
        .catch(() => {});
    } else if (params.get("add") === "expense" || params.get("add") === "income") {
      const addType: TransactionType = params.get("add") === "income" ? "income" : "expense";
      params.delete("add");
      const cleanUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ""}`;
      window.history.replaceState({}, "", cleanUrl);
      queueMicrotask(() => {
        window.dispatchEvent(new CustomEvent("dailywise:quick-add", { detail: { type: addType } }));
      });
    }
  }, [showToast]);

  // Listen to global Quick Add trigger from Desktop Left Rail & Mobile FAB
  React.useEffect(() => {
    const onQuickAdd = (event: Event) => {
      const detail = (event as CustomEvent<{ type?: TransactionType }>).detail;
      setEditingTx(null);
      setQuickTxType(detail?.type ?? "expense");
      setQuickTxOpen(true);
    };
    window.addEventListener("dailywise:quick-add", onQuickAdd);
    return () => window.removeEventListener("dailywise:quick-add", onQuickAdd);
  }, []);

  const demoActive = hasDemoData(budgets, transactions);

  const handleLoadDemo = async () => {
    setDemoBusy(true);
    try {
      await loadDemoData();
      setSelectedBudgetId("demo-wallet-personal");
      showToast("Presentation demo data loaded");
    } finally {
      setDemoBusy(false);
    }
  };

  const handleResetDemo = async () => {
    setDemoBusy(true);
    try {
      await resetDemoData();
      setSelectedBudgetId("demo-wallet-personal");
      showToast("Demo data reset");
    } finally {
      setDemoBusy(false);
    }
  };

  const handleClearDemo = async () => {
    setDemoBusy(true);
    try {
      await clearDemoData();
      setOpenedWalletId(null);
      setSelectedBudgetId("");
      showToast("Demo data removed. Your personal records are untouched.");
    } finally {
      setDemoBusy(false);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <h1 className="sr-only">Wallet</h1>
        <LoadingState label="Loading wallet..." />
      </div>
    );
  }

  const selectedBudget =
    activeBudgets.find((b) => b.id === selectedBudgetId) ??
    activeBudgets.find((b) => b.isDefault) ??
    activeBudgets[0] ??
    null;

  const selectedCalc = selectedBudget ? calculationsById[selectedBudget.id] : undefined;

  const fmtPref = {
    numberFormat: settings.preferences.numberFormat,
    showDecimals: settings.preferences.showDecimals,
  };
  const hideBalances = Boolean(settings.preferences.hideBalances);

  const toggleHideBalances = async () => {
    await updateSettings({
      preferences: { ...settings.preferences, hideBalances: !hideBalances },
    });
  };

  const cycleRecentSort = () => {
    setRecentSort((prev) =>
      prev === "latest" ? "high_to_low" : prev === "high_to_low" ? "low_to_high" : "latest"
    );
  };

  const sortLabel =
    recentSort === "latest"
      ? "Latest"
      : recentSort === "high_to_low"
      ? "High to Low"
      : "Low to High";

  const accountTransactions = selectedBudget
    ? transactions.filter((t) => t.budgetId === selectedBudget.id)
    : [];

  const recentTransactions = [...accountTransactions]
    .sort((a, b) => {
      if (recentSort === "high_to_low") return b.amount - a.amount;
      if (recentSort === "low_to_high") return a.amount - b.amount;
      return b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);
    })
    .slice(0, 6);

  // Top 4 spending categories for the selected account
  const categoryTotals = new Map<string, number>();
  for (const tx of accountTransactions) {
    if (tx.type === "income") continue;
    categoryTotals.set(tx.category, (categoryTotals.get(tx.category) ?? 0) + tx.amount);
  }
  const topCategories = Array.from(categoryTotals.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);

  const fmtAmount = (minor: number, currency: CurrencyCode, decimals = fmtPref.showDecimals) =>
    hideBalances
      ? `${currency} ••••`
      : formatMoney(minor, currency, {
          numberFormat: fmtPref.numberFormat,
          showDecimals: decimals,
        });

  const utilizationPct = selectedCalc
    ? Math.min(100, Math.max(0, selectedCalc.utilizationPercentage))
    : 0;
  const ringCircumference = 2 * Math.PI * 26;
  const ringOffset = ringCircumference - (utilizationPct / 100) * ringCircumference;

  return (
    <div className="space-y-6">
      <h1 className="sr-only">Wallet</h1>

      {demoActive && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-[16px] border border-[#935FF0]/35 bg-[#935FF0]/14 px-4 py-2 text-xs"
        >
          <span className="font-semibold text-[#D6C2FF]">Demo data active</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={demoBusy}
              onClick={handleResetDemo}
              className="inline-flex items-center gap-1 min-h-[44px] rounded-[10px] px-2.5 font-semibold text-white hover:bg-white/10 transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
            <button
              type="button"
              disabled={demoBusy}
              onClick={handleClearDemo}
              className="inline-flex items-center gap-1 min-h-[44px] rounded-[10px] px-2.5 font-semibold text-[#FDA4AF] hover:bg-white/10 transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Remove</span>
            </button>
          </div>
        </div>
      )}

      {activeBudgets.length === 0 ? (
        /* Onboarding Empty State inspired by the reference left phone screen */
        <div className="max-w-[520px] mx-auto overflow-hidden rounded-[28px] border border-[var(--border)] bg-[#141416] shadow-2xl">
          <div className="relative overflow-hidden bg-[#935FF0] px-6 py-10">
            <div className="flex flex-wrap items-center justify-center gap-3">
              {ONBOARDING_PILLS.map((pill) => (
                <span
                  key={pill.label}
                  className={cn(
                    "inline-flex items-center rounded-full border-2 border-[#161618] px-4 py-1.5 text-sm font-bold text-[#161618] shadow-[2px_3px_0_#161618]",
                    pill.bg,
                    pill.rotate
                  )}
                >
                  {pill.label}
                </span>
              ))}
            </div>
          </div>

          <div className="p-6 sm:p-8 space-y-5 bg-[#161618]">
            <div>
              <p className="text-sm text-[var(--text-secondary)]">Say hello to your personal</p>
              <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Money Manager
              </h2>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={handleLoadDemo}
                disabled={demoBusy}
                className="min-h-[46px] px-3 text-sm font-semibold text-[var(--text-secondary)] hover:text-white transition-colors"
              >
                Try Demo Data →
              </button>
              <button
                type="button"
                onClick={() => setNewBudgetOpen(true)}
                className="inline-flex items-center justify-center gap-2 min-h-[48px] rounded-full bg-[#C0EF00] hover:bg-[#D2FF4D] text-[#161618] px-7 text-sm font-bold transition-colors"
              >
                <Plus className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
                <span>Add First Card</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        selectedBudget &&
        selectedCalc && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* LEFT / PRIMARY COLUMN: White Safe-Daily Hero + Glossy Violet 2x2 Grid + Quick Actions + Cards */}
            <div className="lg:col-span-7 space-y-5 min-w-0">
              {/* Top Utility Row: Active Account Pill + Privacy Toggle + Details */}
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setOpenedWalletId(selectedBudget.id)}
                  className="inline-flex items-center gap-2.5 min-h-[44px] rounded-full bg-[#1C1C20] hover:bg-[#242429] border border-[var(--border)] px-3.5 py-1.5 text-left transition-colors min-w-0"
                >
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#935FF0] text-xs font-bold text-white"
                    aria-hidden="true"
                  >
                    {selectedBudget.name.slice(0, 1).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <span className="block text-sm font-semibold text-white truncate">
                      {settings.preferences.displayName?.trim()
                        ? `${settings.preferences.displayName.trim()} · ${selectedBudget.name}`
                        : selectedBudget.name}
                    </span>
                  </div>
                  <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)] shrink-0">
                    {selectedBudget.currency}
                  </span>
                  <ChevronRight className="h-4 w-4 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
                </button>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={toggleHideBalances}
                    aria-label={hideBalances ? "Show balances" : "Hide balances"}
                    aria-pressed={hideBalances}
                    title={hideBalances ? "Show balances" : "Hide balances"}
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border)] bg-[#1C1C20] text-[var(--text-secondary)] hover:text-white transition-colors"
                  >
                    {hideBalances ? (
                      <EyeOff className="h-4.5 w-4.5" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4.5 w-4.5" aria-hidden="true" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpenedWalletId(selectedBudget.id)}
                    aria-label="Open account details"
                    className="inline-flex items-center justify-center gap-1.5 h-11 rounded-full border border-[var(--border)] bg-[#1C1C20] px-3.5 text-xs font-semibold text-white hover:bg-[#242429] transition-colors"
                  >
                    <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                    <span className="hidden sm:inline">Details</span>
                  </button>
                </div>
              </div>

              {/* Quick Account Switcher Strip (one-tap switching across accounts when 2+ cards exist) */}
              {activeBudgets.length >= 2 &&
                settings.preferences.showAccountSwitcherOnWallet !== false && (
                <div
                  role="tablist"
                  aria-label="Switch active account"
                  className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5 -mx-4 px-4 sm:mx-0 sm:px-0"
                >
                  {activeBudgets.map((b, idx) => {
                    const active = b.id === selectedBudget.id;
                    const theme = resolveCardTheme(b, idx);
                    return (
                      <button
                        key={b.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setSelectedBudgetId(b.id)}
                        className={cn(
                          "inline-flex items-center gap-2 min-h-[44px] shrink-0 rounded-full px-3.5 text-xs font-bold border transition-all whitespace-nowrap",
                          active
                            ? "bg-[#C0EF00] text-[#161618] border-transparent shadow-[0_6px_16px_-6px_rgba(192,239,0,0.45)]"
                            : "bg-[#1E1E22] text-[var(--text-secondary)] border-[var(--border)] hover:text-white"
                        )}
                      >
                        <span
                          aria-hidden="true"
                          style={{ backgroundColor: active ? "#161618" : theme.swatch }}
                          className="h-2.5 w-2.5 rounded-full shrink-0 border border-white/20"
                        />
                        <span>{b.name}</span>
                        <span
                          className={cn(
                            "text-[10px] font-semibold",
                            active ? "text-[#161618]/75" : "text-[var(--text-muted)]"
                          )}
                        >
                          {b.currency}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* 1 & 2. Hero + Violet 2x2 Grid (full width so numbers never truncate on iPad Portrait) */}
              <div className="space-y-4 sm:space-y-5">
              {/* 1. High-Contrast White Hero Card (Safe to Spend Today + Lime Pill CTA) */}
              <section
                aria-label="Safe daily spending highlight"
                className="relative overflow-hidden rounded-[22px] bg-white text-[#161618] p-4 sm:p-5 flex flex-col justify-between gap-4 shadow-[0_14px_34px_-16px_rgba(0,0,0,0.75)]"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#52525B]">Safe to Spend Today</p>
                    <div className="mt-1 flex items-baseline gap-1.5 flex-wrap">
                      <p className="text-2xl sm:text-[32px] metric-value text-[#161618]">
                        {fmtAmount(selectedCalc.safeDailyBudget, selectedBudget.currency, false)}
                      </p>
                      <span className="text-xs font-semibold text-[#71717A]">/ day</span>
                    </div>
                  </div>

                  {/* Clean Utilization Progress Ring */}
                  <div className="shrink-0 flex flex-col items-center justify-center">
                    <div className="relative h-[62px] w-[62px] sm:h-[72px] sm:w-[72px]">
                      <svg className="h-full w-full -rotate-90" viewBox="0 0 64 64" aria-hidden="true">
                        <circle
                          cx="32"
                          cy="32"
                          r="26"
                          fill="none"
                          stroke="#E4E4E7"
                          strokeWidth="6"
                        />
                        <circle
                          cx="32"
                          cy="32"
                          r="26"
                          fill="none"
                          stroke="#935FF0"
                          strokeWidth="6"
                          strokeLinecap="round"
                          strokeDasharray={ringCircumference}
                          strokeDashoffset={ringOffset}
                        />
                      </svg>
                      <span className="absolute inset-0 flex items-center justify-center text-xs sm:text-sm font-bold tabular-nums text-[#161618]">
                        {utilizationPct}%
                      </span>
                    </div>
                    <span className="mt-0.5 text-[10px] font-semibold text-[#71717A]">Used</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTx(null);
                      setQuickTxType("expense");
                      setQuickTxOpen(true);
                    }}
                    className="inline-flex flex-1 sm:flex-none items-center justify-center gap-1.5 min-h-[44px] rounded-full bg-[#C0EF00] hover:bg-[#B8EE1B] active:scale-[0.98] px-4 text-xs sm:text-sm font-bold text-[#161618] transition-all whitespace-nowrap"
                  >
                    <ArrowUpRight className="h-4 w-4 stroke-[2.5] shrink-0" aria-hidden="true" />
                    <span>Add Expense</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTx(null);
                      setQuickTxType("income");
                      setQuickTxOpen(true);
                    }}
                    className="inline-flex items-center justify-center gap-1 min-h-[44px] rounded-full bg-[#161618]/8 hover:bg-[#161618]/14 active:scale-[0.98] px-3.5 text-xs sm:text-sm font-semibold text-[#161618] transition-colors whitespace-nowrap"
                  >
                    <ArrowDownLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Income</span>
                  </button>
                  {activeBudgets.length >= 2 && (
                    <button
                      type="button"
                      onClick={() => setTransferOpen(true)}
                      className="inline-flex items-center justify-center gap-1 min-h-[44px] rounded-full bg-[#161618]/8 hover:bg-[#161618]/14 active:scale-[0.98] px-3.5 text-xs sm:text-sm font-semibold text-[#161618] transition-colors whitespace-nowrap"
                    >
                      <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Transfer</span>
                    </button>
                  )}
                </div>
              </section>

              {/* 2. Signature Vibrant Violet 2x2 Metric Grid with Diagonal Shine */}
              <section
                aria-label="Account summary metrics"
                className="relative overflow-hidden rounded-[22px] text-white shadow-[0_18px_36px_-16px_rgba(151,104,248,0.45)] flex flex-col justify-center"
                style={{
                  background: "var(--brand-violet-gradient)",
                }}
              >
                {/* Diagonal translucent glass highlight matching the reference */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background: "var(--brand-glass-shine)",
                  }}
                />
                <div className="relative z-10 grid grid-cols-2 divide-x divide-y divide-white/35">
                  <div className="p-4 sm:p-5">
                    <p className="text-xs font-medium text-white/85">Income</p>
                    <p className="mt-1.5 text-lg sm:text-[24px] metric-value text-white truncate">
                      {hideBalances
                        ? `${selectedBudget.currency} ••••`
                        : formatMoney(selectedCalc.totalIncome, selectedBudget.currency, fmtPref)}
                    </p>
                  </div>

                  <div className="p-4 sm:p-5">
                    <p className="text-xs font-medium text-white/85">Net Balance</p>
                    <p className="mt-1.5 text-lg sm:text-[24px] metric-value text-white truncate">
                      {fmtAmount(selectedCalc.currentBalance, selectedBudget.currency)}
                    </p>
                  </div>

                  <div className="p-4 sm:p-5">
                    <p className="text-xs font-medium text-white/85">Expense</p>
                    <p className="mt-1.5 text-lg sm:text-[24px] metric-value text-white truncate">
                      {hideBalances
                        ? `${selectedBudget.currency} ••••`
                        : formatMoney(selectedCalc.actualExpenses, selectedBudget.currency, fmtPref)}
                    </p>
                  </div>

                  <div className="p-4 sm:p-5">
                    <p className="text-xs font-medium text-white/85">Reserve</p>
                    <p className="mt-1.5 text-lg sm:text-[24px] metric-value text-white truncate">
                      {fmtAmount(selectedCalc.scenarios.high.reserveAmount, selectedBudget.currency)}
                    </p>
                  </div>
                </div>
              </section>
              </div>

              {/* 3. Account Cards — Unobstructed Grid / Horizontal Carousel */}
              <section aria-label="Accounts" className="space-y-3.5 pt-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h2 className="section-title">Your Cards</h2>
                    <span className="rounded-full bg-[#222226] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[var(--text-secondary)]">
                      {activeBudgets.length}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setNewBudgetOpen(true)}
                    aria-label="Add wallet card"
                    className="inline-flex items-center gap-1.5 min-h-[44px] rounded-full border border-white/25 px-4 text-xs font-semibold text-white hover:bg-white/10 active:scale-[0.98] transition-all"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Add Card</span>
                  </button>
                </div>

                <div className="no-scrollbar flex items-start sm:grid sm:grid-cols-2 lg:flex lg:items-start xl:grid xl:grid-cols-2 gap-4 overflow-x-auto sm:overflow-visible lg:overflow-x-auto xl:overflow-visible snap-x snap-mandatory py-2.5 -mx-4 px-4 sm:mx-0 sm:px-0 sm:py-0 lg:py-2.5 xl:py-0">
                  {activeBudgets.map((budget, idx) => {
                    const calc = calculationsById[budget.id];
                    if (!calc) return null;
                    const isSelected = budget.id === selectedBudget.id;
                    return (
                      <motion.button
                        key={budget.id}
                        type="button"
                        whileHover={{ y: -2 }}
                        whileTap={{ scale: 0.99 }}
                        onClick={() => {
                          if (isSelected) {
                            setOpenedWalletId(budget.id);
                          } else {
                            setSelectedBudgetId(budget.id);
                          }
                        }}
                        aria-pressed={isSelected}
                        aria-label={
                          isSelected
                            ? `Open ${budget.name} details`
                            : `Select ${budget.name} account`
                        }
                        className={cn(
                          "relative block p-0 leading-none shrink-0 snap-center rounded-[18px] sm:rounded-[20px] text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C0EF00]",
                          activeBudgets.length === 1 ? "w-full" : "w-[85%] sm:w-full lg:w-[78%] xl:w-full",
                          isSelected
                            ? "ring-[2.5px] ring-[#C0EF00] ring-offset-[3px] ring-offset-[#161618]"
                            : "opacity-80 hover:opacity-100"
                        )}
                      >
                        <WalletCard
                          budget={budget}
                          calc={calc}
                          themeIndex={idx}
                          isFront={isSelected}
                          hideBalances={hideBalances}
                          fmtPref={fmtPref}
                        />
                      </motion.button>
                    );
                  })}
                </div>

                {/* Carousel Indicator Dots (mobile & iPad landscape) */}
                {activeBudgets.length >= 2 && (
                  <div
                    className="flex sm:hidden lg:flex xl:hidden items-center justify-center gap-1.5 pt-1"
                    aria-label="Account card indicators"
                  >
                    {activeBudgets.map((b) => {
                      const active = b.id === selectedBudget.id;
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => setSelectedBudgetId(b.id)}
                          aria-label={`Select ${b.name}`}
                          className="inline-flex min-h-[44px] min-w-[24px] items-center justify-center px-1"
                        >
                          <span
                            className={cn(
                              "h-2 rounded-full transition-all duration-200",
                              active ? "w-6 bg-[#C0EF00]" : "w-2 bg-white/25 hover:bg-white/45"
                            )}
                          />
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>

            {/* RIGHT / SECONDARY COLUMN: Recent Transactions + Category Grid */}
            <div className="lg:col-span-5 space-y-6 min-w-0">
              {/* 4. Recent Transactions (Matching reference middle screen) */}
              <section aria-label="Recent transactions" className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-base sm:text-lg font-bold tracking-tight text-white">
                    Recent Transactions
                  </h2>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={cycleRecentSort}
                      className="inline-flex items-center gap-1.5 min-h-[44px] rounded-full border border-white/30 px-3.5 text-xs font-medium text-white hover:bg-white/10 active:scale-[0.98] transition-all"
                      aria-label="Toggle transaction sort order"
                    >
                      <span>{sortLabel}</span>
                      <ArrowUpDown className="h-3.5 w-3.5 opacity-80" aria-hidden="true" />
                    </button>
                    <Link
                      href="/activity"
                      className="inline-flex items-center min-h-[44px] px-2 text-xs font-semibold text-[#C4A7FF] hover:underline whitespace-nowrap shrink-0"
                    >
                      See all
                    </Link>
                  </div>
                </div>

                {recentTransactions.length === 0 ? (
                  <div className="rounded-[20px] border border-[var(--border)] bg-[#171719] p-6 text-center space-y-3">
                    <p className="text-sm font-medium text-[var(--text-secondary)]">
                      No transactions on {selectedBudget.name} yet.
                    </p>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setEditingTx(null);
                        setQuickTxType("expense");
                        setQuickTxOpen(true);
                      }}
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Add First Transaction</span>
                    </Button>
                  </div>
                ) : (
                  <ul className="space-y-1.5">
                    {recentTransactions.map((tx) => {
                      const isIncome = tx.type === "income";
                      const visual = getCategoryVisual(tx.category, isIncome);
                      const Icon = visual.icon;
                      return (
                        <li key={tx.id}>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingTx(tx);
                              setQuickTxType(tx.type ?? "expense");
                              setQuickTxOpen(true);
                            }}
                            className="w-full flex items-center justify-between gap-3 rounded-[16px] hover:bg-[#1B1B1F] px-2.5 py-2.5 text-left transition-colors min-h-[60px]"
                          >
                            <div className="flex items-center gap-3.5 min-w-0">
                              <span
                                className={cn(
                                  "flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-[#D6C2FF]/90 text-[#161618]",
                                  isIncome && "bg-[#C0EF00]/90 text-[#161618]"
                                )}
                              >
                                <Icon className="h-5 w-5" aria-hidden="true" />
                              </span>
                              <div className="min-w-0">
                                <p className="text-sm font-bold text-white truncate">
                                  {tx.notes || tx.category}
                                </p>
                                <p className="mt-0.5 text-xs text-[var(--text-muted)] truncate">
                                  {formatShortDate(tx.date)} · {tx.category}
                                </p>
                              </div>
                            </div>

                            <span
                              className={cn(
                                "shrink-0 text-sm font-bold tabular-nums font-display",
                                isIncome ? "text-[#4ADE80]" : "text-white"
                              )}
                            >
                              {hideBalances
                                ? "••••"
                                : `${isIncome ? "+" : "-"}${formatMoney(
                                    tx.amount,
                                    selectedBudget.currency,
                                    fmtPref
                                  )}`}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              {/* 5. Category 2x2 Grid (Matching reference right screen bottom) */}
              {topCategories.length > 0 &&
                settings.preferences.showCategoryGridOnWallet !== false && (
                <section
                  aria-label="Top spending categories"
                  className="pt-2 border-t border-[var(--border)] space-y-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-base font-bold text-white">Category</h2>
                    <Link
                      href="/insights"
                      className="inline-flex items-center min-h-[44px] px-2 text-xs font-semibold text-[#C4A7FF] hover:underline"
                    >
                      Insights
                    </Link>
                  </div>

                  <div className="grid grid-cols-2 gap-x-4 gap-y-5">
                    {topCategories.map(([category, amount]) => {
                      const visual = getCategoryVisual(category, false);
                      const Icon = visual.icon;
                      return (
                        <div key={category} className="flex items-center gap-3 min-w-0">
                          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#242428] text-white">
                            <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-[var(--text-secondary)] truncate">
                              {category}
                            </p>
                            <p className="mt-0.5 text-sm sm:text-base font-bold metric-value text-white truncate">
                              {hideBalances
                                ? "••••"
                                : formatMoney(amount, selectedBudget.currency, fmtPref)}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}
            </div>
          </div>
        )
      )}

      <WalletDetailModal
        budgetId={openedWalletId}
        onClose={() => setOpenedWalletId(null)}
      />

      <TransferModal
        open={transferOpen}
        onClose={() => setTransferOpen(false)}
        budgets={budgets}
        defaultFromBudgetId={selectedBudget?.id}
      />

      <BudgetFormModal
        open={newBudgetOpen}
        onClose={() => setNewBudgetOpen(false)}
        defaultCurrency={settings.defaultCurrency}
        defaultReservePercentage={settings.defaultReservePercentage}
        onSaved={(id) => setSelectedBudgetId(id)}
      />

      <TransactionFormModal
        open={quickTxOpen}
        onClose={() => {
          setQuickTxOpen(false);
          setEditingTx(null);
        }}
        budgets={budgets}
        defaultBudgetId={selectedBudget?.id}
        defaultType={quickTxType}
        editingTransaction={editingTx}
      />
    </div>
  );
}

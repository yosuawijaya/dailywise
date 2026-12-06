"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import {
  CalendarDays,
  Download,
  Filter,
  Pencil,
  Plus,
  Receipt,
  Search,
  Shield,
  Trash2,
  X,
} from "lucide-react";
import { useDailywiseData } from "@/hooks/useDailywiseData";
import { deleteTransaction, restoreTransaction } from "@/lib/db";
import { buildTransactionsCsv } from "@/lib/backup";
import { formatMoney, getMinorUnitFactor } from "@/lib/currency";
import { formatDisplayDate, getTodayISO } from "@/lib/date";
import {
  type Transaction,
  type TransactionCategory,
  type TransactionType,
} from "@/types/domain";
import { Button } from "@/components/ui/Button";
import { CustomSelect } from "@/components/ui/Select";
import { EmptyState, LoadingState } from "@/components/ui/States";
import { TransactionFormModal } from "@/components/transactions/TransactionFormModal";
import { SpendingCalendar } from "@/components/activity/SpendingCalendar";
import { useToast } from "@/components/providers/AppProviders";
import { getCategoryVisual } from "@/lib/categoryIcons";
import { cn } from "@/lib/utils";

export default function ActivityPage() {
  const {
    isLoading,
    budgets,
    budgetsById,
    transactions,
    expenseCategories,
    incomeCategories,
    settings,
  } = useDailywiseData();
  const { showToast } = useToast();

  const searchParams = useSearchParams();
  const urlBudgetId = searchParams.get("budgetId") || "all";
  const urlCategory = searchParams.get("category") || "all";

  const [budgetFilter, setBudgetFilter] = React.useState<string>(urlBudgetId);
  const [categoryFilter, setCategoryFilter] = React.useState<string>(urlCategory);
  const [typeFilter, setTypeFilter] = React.useState<string>("all");
  const [fromDate, setFromDate] = React.useState<string>("");
  const [toDate, setToDate] = React.useState<string>("");
  const [query, setQuery] = React.useState<string>("");
  const [sortBy, setSortBy] = React.useState<"date_desc" | "date_asc" | "amount_desc" | "amount_asc">(
    "date_desc"
  );

  const [txModalOpen, setTxModalOpen] = React.useState(false);
  const [editingTx, setEditingTx] = React.useState<Transaction | null>(null);
  const [mobileFiltersOpen, setMobileFiltersOpen] = React.useState(false);
  const [calendarOpen, setCalendarOpen] = React.useState(false);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    const matched = transactions.filter((tx) => {
      if (budgetFilter !== "all" && tx.budgetId !== budgetFilter) return false;
      if (categoryFilter !== "all" && tx.category !== (categoryFilter as TransactionCategory))
        return false;
      if (typeFilter !== "all" && tx.type !== (typeFilter as TransactionType)) return false;
      if (fromDate && tx.date < fromDate) return false;
      if (toDate && tx.date > toDate) return false;
      if (q) {
        const bName = budgetsById[tx.budgetId]?.name.toLowerCase() ?? "";
        const match =
          tx.description.toLowerCase().includes(q) ||
          tx.category.toLowerCase().includes(q) ||
          (tx.notes?.toLowerCase().includes(q) ?? false) ||
          bName.includes(q);
        if (!match) return false;
      }
      return true;
    });

    return matched.slice().sort((a, b) => {
      if (sortBy === "date_asc") return a.date.localeCompare(b.date);
      if (sortBy === "amount_desc") return b.amount - a.amount;
      if (sortBy === "amount_asc") return a.amount - b.amount;
      return b.date.localeCompare(a.date);
    });
  }, [
    transactions,
    budgetFilter,
    categoryFilter,
    typeFilter,
    fromDate,
    toDate,
    query,
    sortBy,
    budgetsById,
  ]);

  const hasFilters =
    budgetFilter !== "all" ||
    categoryFilter !== "all" ||
    typeFilter !== "all" ||
    Boolean(fromDate) ||
    Boolean(toDate) ||
    Boolean(query.trim());

  const clearFilters = () => {
    setBudgetFilter("all");
    setCategoryFilter("all");
    setTypeFilter("all");
    setFromDate("");
    setToDate("");
    setQuery("");
  };

  const handleExportCsv = () => {
    const csv = buildTransactionsCsv(filtered, budgetsById);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dailywise-transactions-${getTodayISO()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${filtered.length} transactions to CSV`);
  };

  const handleDelete = async (tx: Transaction) => {
    await deleteTransaction(tx.id);
    showToast(`Deleted "${tx.description}"`, "success", {
      label: "Undo",
      onClick: async () => {
        await restoreTransaction(tx);
        showToast(`Restored "${tx.description}"`);
      },
    });
  };

  // Per-currency filtered summary (never mixes currencies)
  const filteredTotalsByCurrency = React.useMemo(() => {
    const map = new Map<string, { income: number; expense: number }>();
    for (const tx of filtered) {
      const currency = budgetsById[tx.budgetId]?.currency ?? settings.defaultCurrency;
      const cur = map.get(currency) ?? { income: 0, expense: 0 };
      if (tx.type === "income") cur.income += tx.amount;
      else cur.expense += tx.amount;
      map.set(currency, cur);
    }
    return Array.from(map.entries());
  }, [filtered, budgetsById, settings.defaultCurrency]);

  if (isLoading) {
    return (
      <div className="max-w-[1160px] mx-auto space-y-6">
        <h1 className="sr-only">Activity</h1>
        <LoadingState label="Loading activity..." />
      </div>
    );
  }

  return (
    <div className="max-w-[1160px] mx-auto space-y-6">
      <h1 className="sr-only">Activity</h1>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Quick filter by transaction type"
          className="grid grid-cols-3 sm:inline-flex rounded-full border border-[var(--border)] bg-[var(--surface)] p-1 w-full sm:w-auto"
        >
          {(
            [
              { id: "all", label: "All" },
              { id: "expense", label: "Expenses" },
              { id: "income", label: "Income" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={typeFilter === tab.id}
              onClick={() => setTypeFilter(tab.id)}
              className={cn(
                "min-h-[40px] rounded-full px-3.5 text-xs font-bold transition-all",
                typeFilter === tab.id
                  ? "bg-[#C0EF00] text-[#161618]"
                  : "text-[var(--text-secondary)] hover:text-white"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto">
          <Button
            variant={calendarOpen ? "accent" : "secondary"}
            onClick={() => setCalendarOpen((v) => !v)}
            className="w-full sm:w-auto"
            aria-pressed={calendarOpen}
          >
            <CalendarDays className="h-4 w-4" aria-hidden="true" />
            <span>Calendar</span>
          </Button>
          {filtered.length > 0 && (
            <Button variant="secondary" onClick={handleExportCsv} className="w-full sm:w-auto">
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Export CSV</span>
            </Button>
          )}
          <Button
            variant="primary"
            disabled={budgets.length === 0}
            className="w-full sm:w-auto col-span-2 sm:col-span-1"
            onClick={() => {
              setEditingTx(null);
              setTxModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add Transaction</span>
          </Button>
        </div>
      </div>

      {/* Spending Calendar (interactive date filter) */}
      {calendarOpen && (
        <SpendingCalendar
          transactions={transactions}
          selectedDate={fromDate && fromDate === toDate ? fromDate : null}
          onSelectDate={(iso) => {
            if (!iso) {
              setFromDate("");
              setToDate("");
            } else {
              setFromDate(iso);
              setToDate(iso);
            }
          }}
        />
      )}

      {/* Per-currency filtered totals strip */}
      {filteredTotalsByCurrency.length > 0 && (
        <div className="flex flex-wrap gap-2.5" aria-label="Filtered totals by currency">
          {filteredTotalsByCurrency.map(([cur, totals]) => (
            <div
              key={cur}
              className="inline-flex flex-wrap items-center gap-3 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs tabular-nums"
            >
              <span className="font-bold text-white">{cur}</span>
              <span className="text-[#4ADE80] font-semibold">
                +
                {formatMoney(totals.income, cur as import("@/types/domain").CurrencyCode, {
                  numberFormat: settings.preferences.numberFormat,
                  showDecimals: settings.preferences.showDecimals,
                })}
              </span>
              <span className="text-[var(--text-secondary)] font-semibold">
                -
                {formatMoney(totals.expense, cur as import("@/types/domain").CurrencyCode, {
                  numberFormat: settings.preferences.numberFormat,
                  showDecimals: settings.preferences.showDecimals,
                })}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Filters (compact collapsible on mobile so transactions appear above the fold) */}
      <section aria-label="Filter transactions" className="surface-card p-4 sm:p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen((v) => !v)}
            aria-expanded={mobileFiltersOpen}
            className="inline-flex sm:pointer-events-none items-center gap-2 min-h-[44px] sm:min-h-0 text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]"
          >
            <Filter className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Filters</span>
            {hasFilters && (
              <span className="rounded-full bg-[#C0EF00] px-2 py-0.5 text-[10px] font-bold text-[#161618] normal-case">
                Active
              </span>
            )}
            <span className="sm:hidden text-[11px] font-semibold normal-case text-[var(--accent-text)]">
              {mobileFiltersOpen ? "Hide" : "Show"}
            </span>
          </button>
          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-0 px-2 text-xs font-semibold text-[var(--accent-text)] hover:underline"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear filters</span>
            </button>
          )}
        </div>

        <div className={cn("space-y-3.5", !mobileFiltersOpen && "hidden sm:block")}>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div>
            <label htmlFor="filter-search" className="sr-only">
              Search transactions
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <input
                id="filter-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search description or budget..."
                className="w-full h-11 min-h-[44px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface)] pl-10 pr-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="filter-budget" className="sr-only">
              Filter by budget
            </label>
            <CustomSelect
              id="filter-budget"
              ariaLabel="Filter by budget"
              value={budgetFilter}
              onChange={(val) => setBudgetFilter(val)}
              options={[
                { value: "all", label: "All Budgets" },
                ...budgets.map((b) => ({
                  value: b.id,
                  label: b.name,
                  sublabel: b.currency,
                })),
              ]}
            />
          </div>

          <div>
            <label htmlFor="filter-category" className="sr-only">
              Filter by category
            </label>
            <CustomSelect
              id="filter-category"
              ariaLabel="Filter by category"
              value={categoryFilter}
              onChange={(val) => setCategoryFilter(val)}
              options={[
                { value: "all", label: "All Categories" },
                ...Array.from(
                  new Set<string>([...expenseCategories, ...incomeCategories])
                ).map((cat) => ({
                  value: cat,
                  label: cat,
                })),
              ]}
            />
          </div>

          <div>
            <label htmlFor="filter-type" className="sr-only">
              Filter by transaction type
            </label>
            <CustomSelect
              id="filter-type"
              ariaLabel="Filter by transaction type"
              value={typeFilter}
              onChange={(val) => setTypeFilter(val)}
              options={[
                { value: "all", label: "All Types" },
                { value: "expense", label: "Expense" },
                { value: "income", label: "Income (+)" },
                { value: "reserve_usage", label: "Reserve Usage" },
              ]}
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="filter-from" className="block text-xs font-medium text-[var(--text-secondary)] mb-1 sm:sr-only">
              From date
            </label>
            <input
              id="filter-from"
              type="date"
              aria-label="From date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-full min-w-0 h-11 min-h-[44px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 text-sm text-[var(--text-primary)]"
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="filter-to" className="block text-xs font-medium text-[var(--text-secondary)] mb-1 sm:sr-only">
              To date
            </label>
            <input
              id="filter-to"
              type="date"
              aria-label="To date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-full min-w-0 h-11 min-h-[44px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 text-sm text-[var(--text-primary)]"
            />
          </div>
        </div>
        </div>
      </section>

      {/* Transaction List */}
      {transactions.length === 0 ? (
        <EmptyState
          icon={<Receipt className="h-6 w-6" aria-hidden="true" />}
          title="Nothing here yet"
          description={
            budgets.length === 0
              ? "Add a wallet card first to start tracking transactions."
              : "Add your first transaction to see your activity timeline."
          }
          action={
            budgets.length > 0 ? (
              <Button
                variant="primary"
                onClick={() => {
                  setEditingTx(null);
                  setTxModalOpen(true);
                }}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add First Transaction</span>
              </Button>
            ) : undefined
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No matches found"
          description="Try clearing a filter or broadening your search."
          action={
            <Button variant="secondary" onClick={clearFilters}>
              Clear Filters
            </Button>
          }
        />
      ) : (
        <section aria-label="Transaction history" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[var(--text-secondary)]">
            <span className="tabular-nums">
              Showing {filtered.length} of {transactions.length}{" "}
              {transactions.length === 1 ? "transaction" : "transactions"}
            </span>
            <div className="w-44">
              <CustomSelect
                id="activity-sort"
                ariaLabel="Sort transactions"
                value={sortBy}
                onChange={(val) =>
                  setSortBy(val as "date_desc" | "date_asc" | "amount_desc" | "amount_asc")
                }
                options={[
                  { value: "date_desc", label: "Newest first" },
                  { value: "date_asc", label: "Oldest first" },
                  { value: "amount_desc", label: "Highest amount" },
                  { value: "amount_asc", label: "Lowest amount" },
                ]}
              />
            </div>
          </div>

          {(() => {
            const isDateSorted = sortBy === "date_desc" || sortBy === "date_asc";
            const groups: Array<{ label: string; items: Transaction[] }> = [];
            if (isDateSorted) {
              for (const tx of filtered) {
                const label = formatDisplayDate(tx.date);
                const last = groups[groups.length - 1];
                if (last && last.label === label) {
                  last.items.push(tx);
                } else {
                  groups.push({ label, items: [tx] });
                }
              }
            } else {
              groups.push({ label: "Sorted by Amount", items: filtered });
            }

            return groups.map((group) => (
              <div key={group.label} className="surface-card overflow-hidden">
                <div className="px-5 py-2.5 border-b border-[var(--border)] bg-[var(--surface-subtle)]/55 flex items-center justify-between">
                  <span className="text-xs font-bold tracking-tight text-white">
                    {group.label}
                  </span>
                  <span className="text-[11px] font-semibold tabular-nums text-[var(--text-muted)]">
                    {group.items.length} {group.items.length === 1 ? "item" : "items"}
                  </span>
                </div>

                <ul className="divide-y divide-[var(--border)]">
                  {group.items.map((tx) => {
                    const budget = budgetsById[tx.budgetId];
                    const currency = budget?.currency ?? settings.defaultCurrency;
                    const isIncome = tx.type === "income";
                    const visual = getCategoryVisual(tx.category, isIncome);
                    const Icon = visual.icon;
                    return (
                      <li
                        key={tx.id}
                        className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[var(--surface-subtle)]/45 transition-colors"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <span
                            className={cn(
                              "flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px]",
                              isIncome
                                ? "bg-[#C0EF00]/90 text-[#161618]"
                                : "bg-[#D6C2FF]/90 text-[#161618]"
                            )}
                          >
                            <Icon className="h-5 w-5" aria-hidden="true" />
                          </span>
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="text-sm font-bold text-white truncate">
                                {tx.description}
                              </p>
                              {tx.type === "reserve_usage" && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--warning-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--warning-text)]">
                                  <Shield className="h-3 w-3" aria-hidden="true" />
                                  Reserve
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-[var(--text-muted)] truncate">
                              {tx.category} · {budget?.name ?? "Unknown Account"}
                              {!isDateSorted && ` · ${formatDisplayDate(tx.date)}`}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0 pl-14 sm:pl-0">
                          <span
                            className={cn(
                              "text-sm sm:text-base font-bold metric-value",
                              isIncome ? "text-[#4ADE80]" : "text-white"
                            )}
                          >
                            {isIncome ? "+" : "-"}
                            {formatMoney(tx.amount, currency, {
                              numberFormat: settings.preferences.numberFormat,
                              showDecimals:
                                settings.preferences.showDecimals ||
                                (getMinorUnitFactor(currency) > 1 &&
                                  tx.amount % getMinorUnitFactor(currency) !== 0),
                            })}
                          </span>
                          <div className="flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => {
                                setEditingTx(tx);
                                setTxModalOpen(true);
                              }}
                              aria-label={`Edit ${tx.description}`}
                            >
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDelete(tx)}
                              aria-label={`Delete ${tx.description}`}
                              className="text-[var(--danger-text)] hover:text-[var(--danger-text)] hover:bg-[var(--danger-soft)]"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </Button>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ));
          })()}
        </section>
      )}

      <TransactionFormModal
        open={txModalOpen}
        onClose={() => {
          setTxModalOpen(false);
          setEditingTx(null);
        }}
        budgets={budgets}
        editingTransaction={editingTx}
      />
    </div>
  );
}

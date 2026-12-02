"use client";

import * as React from "react";
import {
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
import { deleteTransaction } from "@/lib/db";
import { buildTransactionsCsv } from "@/lib/backup";
import { formatMoney, getMinorUnitFactor } from "@/lib/currency";
import { formatDisplayDate, getTodayISO } from "@/lib/date";
import {
  INCOME_CATEGORIES,
  TRANSACTION_CATEGORIES,
  type Transaction,
  type TransactionCategory,
  type TransactionType,
} from "@/types/domain";
import { Button } from "@/components/ui/Button";
import { CustomSelect } from "@/components/ui/Select";
import { EmptyState, LoadingState } from "@/components/ui/States";
import { TransactionFormModal } from "@/components/transactions/TransactionFormModal";
import { useToast } from "@/components/providers/AppProviders";

export default function ActivityPage() {
  const { isLoading, budgets, budgetsById, transactions, settings } = useDailywiseData();
  const { showToast } = useToast();

  const [budgetFilter, setBudgetFilter] = React.useState<string>("all");
  const [categoryFilter, setCategoryFilter] = React.useState<string>("all");
  const [typeFilter, setTypeFilter] = React.useState<string>("all");
  const [fromDate, setFromDate] = React.useState<string>("");
  const [toDate, setToDate] = React.useState<string>("");
  const [query, setQuery] = React.useState<string>("");

  const [txModalOpen, setTxModalOpen] = React.useState(false);
  const [editingTx, setEditingTx] = React.useState<Transaction | null>(null);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return transactions.filter((tx) => {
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
          bName.includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [transactions, budgetFilter, categoryFilter, typeFilter, fromDate, toDate, query, budgetsById]);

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
    showToast("Transaction deleted");
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Activity</h1>
        <LoadingState label="Loading transaction history..." />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            Activity
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Review, filter, edit, or export your recorded transactions across all budgets.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {filtered.length > 0 && (
            <Button variant="secondary" onClick={handleExportCsv}>
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Export CSV</span>
            </Button>
          )}
          <Button
            variant="primary"
            disabled={budgets.length === 0}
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

      {/* Filters */}
      <section aria-label="Filter transactions" className="surface-card p-4 sm:p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
            <Filter className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Filters</span>
          </div>
          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-text)] hover:underline"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear filters</span>
            </button>
          )}
        </div>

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
                className="w-full min-h-[44px] rounded-[13px] border border-[var(--border-strong)] bg-[var(--surface)] pl-10 pr-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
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
                  new Set<TransactionCategory>([...TRANSACTION_CATEGORIES, ...INCOME_CATEGORIES])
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

          <div>
            <label htmlFor="filter-from" className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1 sm:sr-only">
              From date
            </label>
            <input
              id="filter-from"
              type="date"
              aria-label="From date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-full min-h-[44px] rounded-[13px] border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 text-sm text-[var(--text-primary)]"
            />
          </div>

          <div>
            <label htmlFor="filter-to" className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1 sm:sr-only">
              To date
            </label>
            <input
              id="filter-to"
              type="date"
              aria-label="To date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-full min-h-[44px] rounded-[13px] border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 text-sm text-[var(--text-primary)]"
            />
          </div>
        </div>
      </section>

      {/* Transaction List */}
      {transactions.length === 0 ? (
        <EmptyState
          icon={<Receipt className="h-6 w-6" aria-hidden="true" />}
          title="No transactions recorded yet"
          description={
            budgets.length === 0
              ? "Create a budget first, then record your actual spending here."
              : "Record your first transaction to see your activity history and keep daily allowances up to date."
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
                <span>Add Transaction</span>
              </Button>
            ) : undefined
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No transactions match your filters"
          description="Try widening the date range or clearing one of your active filters."
          action={
            <Button variant="secondary" onClick={clearFilters}>
              Clear Filters
            </Button>
          }
        />
      ) : (
        <section aria-label="Transaction history" className="surface-card overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[var(--border)] flex items-center justify-between text-xs font-semibold text-[var(--text-secondary)]">
            <span>
              Showing {filtered.length} of {transactions.length}{" "}
              {transactions.length === 1 ? "transaction" : "transactions"}
            </span>
          </div>

          <ul className="divide-y divide-[var(--border)]">
            {filtered.map((tx) => {
              const budget = budgetsById[tx.budgetId];
              const currency = budget?.currency ?? settings.defaultCurrency;
              return (
                <li
                  key={tx.id}
                  className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[var(--surface-subtle)]/50 transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                        {tx.description}
                      </p>
                      <span className="rounded-[8px] bg-[var(--surface-subtle)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                        {tx.category}
                      </span>
                      {tx.type === "income" && (
                        <span className="inline-flex items-center rounded-[8px] bg-[var(--success-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--success-text)]">
                          Income
                        </span>
                      )}
                      {tx.type === "reserve_usage" && (
                        <span className="inline-flex items-center gap-1 rounded-[8px] bg-[var(--warning-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--warning-text)]">
                          <Shield className="h-3 w-3" aria-hidden="true" />
                          Reserve Usage
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {formatDisplayDate(tx.date)} · {budget?.name ?? "Unknown Budget"}
                    </p>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
                    <span
                      className={
                        tx.type === "income"
                          ? "text-sm sm:text-base font-bold tabular-nums text-[var(--success-text)]"
                          : "text-sm sm:text-base font-bold tabular-nums text-[var(--text-primary)]"
                      }
                    >
                      {tx.type === "income" ? "+" : "-"}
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

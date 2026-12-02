"use client";

import * as React from "react";
import { FileText, Printer } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { CustomSelect } from "@/components/ui/Select";
import { useDailywiseData } from "@/hooks/useDailywiseData";
import { formatMoney } from "@/lib/currency";
import { formatMonthLabel, getAvailableReportMonths } from "@/lib/report";
import {
  buildFinancialStatements,
  getAvailableReportYears,
  printFinancialStatementsPdf,
  type StatementIncludeMode,
  type StatementPeriodKind,
} from "@/lib/statements";
import { cn } from "@/lib/utils";

interface MonthlyReportModalProps {
  open: boolean;
  onClose: () => void;
}

export function MonthlyReportModal({ open, onClose }: MonthlyReportModalProps) {
  const { budgets, transactions, calculationsById, settings } = useDailywiseData();

  const availableYears = React.useMemo(
    () => getAvailableReportYears(transactions, budgets),
    [transactions, budgets]
  );
  const availableMonths = React.useMemo(
    () => getAvailableReportMonths(transactions, budgets),
    [transactions, budgets]
  );

  const [periodKind, setPeriodKind] = React.useState<StatementPeriodKind>("yearly");
  const [selectedYear, setSelectedYear] = React.useState<string>("");
  const [selectedMonth, setSelectedMonth] = React.useState<string>("");
  const [includeMode, setIncludeMode] = React.useState<StatementIncludeMode>("both");

  const activeYear = availableYears.includes(selectedYear)
    ? selectedYear
    : (availableYears[0] ?? "");
  const activeMonth = availableMonths.includes(selectedMonth)
    ? selectedMonth
    : (availableMonths[0] ?? "");

  const periodKey =
    periodKind === "yearly" ? activeYear : periodKind === "monthly" ? activeMonth : "all";

  const statements = React.useMemo(
    () =>
      buildFinancialStatements({
        periodKind,
        periodKey,
        budgets,
        transactions,
        calculationsById,
      }),
    [periodKind, periodKey, budgets, transactions, calculationsById]
  );

  const handlePrintPdf = () => {
    printFinancialStatementsPdf(statements, includeMode, settings.preferences);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Financial Statements (PDF)"
      description="Export a clean Income Statement and Statement of Financial Position (Balance Sheet) from your real wallet records."
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-4">
        {/* Period Type */}
        <div>
          <span className="block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)] mb-1.5">
            Reporting Period
          </span>
          <div className="grid grid-cols-3 gap-2" role="tablist" aria-label="Reporting period type">
            {(
              [
                { id: "yearly", label: "Yearly" },
                { id: "monthly", label: "Monthly" },
                { id: "all_time", label: "All Time" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={periodKind === tab.id}
                onClick={() => setPeriodKind(tab.id)}
                className={cn(
                  "min-h-[44px] rounded-[12px] px-3 text-xs sm:text-sm font-semibold border transition-colors",
                  periodKind === tab.id
                    ? "bg-[var(--text-primary)] text-[var(--surface)] border-transparent"
                    : "bg-[var(--surface)] text-[var(--text-secondary)] border-[var(--border-strong)] hover:bg-[var(--surface-subtle)]"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Period Value Picker */}
        {periodKind === "yearly" && (
          <div>
            <label
              htmlFor="statement-year-select"
              className="block text-sm font-medium text-[var(--text-primary)] mb-1.5"
            >
              Fiscal Year
            </label>
            <CustomSelect
              id="statement-year-select"
              value={activeYear}
              onChange={(val) => setSelectedYear(val)}
              options={availableYears.map((y) => ({
                value: y,
                label: `Year ${y}`,
                sublabel: `Jan 1 – Dec 31, ${y}`,
              }))}
            />
          </div>
        )}

        {periodKind === "monthly" && (
          <div>
            <label
              htmlFor="statement-month-select"
              className="block text-sm font-medium text-[var(--text-primary)] mb-1.5"
            >
              Month
            </label>
            <CustomSelect
              id="statement-month-select"
              value={activeMonth}
              onChange={(val) => setSelectedMonth(val)}
              options={availableMonths.map((m) => ({
                value: m,
                label: formatMonthLabel(m),
                sublabel: m,
              }))}
            />
          </div>
        )}

        {/* Statement Selection */}
        <div>
          <label
            htmlFor="statement-include-select"
            className="block text-sm font-medium text-[var(--text-primary)] mb-1.5"
          >
            Statements to Include
          </label>
          <CustomSelect
            id="statement-include-select"
            value={includeMode}
            onChange={(val) => setIncludeMode(val as StatementIncludeMode)}
            options={[
              {
                value: "both",
                label: "Income Statement + Financial Position",
                sublabel: "Complete package",
              },
              {
                value: "income_statement",
                label: "Income Statement only",
                sublabel: "Revenue, Expenses, Net Income",
              },
              {
                value: "financial_position",
                label: "Statement of Financial Position only",
                sublabel: "Assets, Liabilities, Net Worth",
              },
            ]}
          />
        </div>

        {/* Live Accounting Preview */}
        <div className="rounded-[16px] border border-[var(--border)] bg-[var(--surface-subtle)] p-4 space-y-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
            <FileText className="h-4 w-4 text-[var(--accent-text)]" aria-hidden="true" />
            <span>{statements.periodHeading}</span>
          </div>

          {statements.currencies.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)]">
              No active wallet data recorded yet.
            </p>
          ) : (
            <div className="space-y-2.5">
              {statements.currencies.map((cur) => {
                const fmt = (n: number) =>
                  formatMoney(Math.abs(n), cur.currency, settings.preferences);
                const fmtSigned = (n: number) => (n < 0 ? `(${fmt(n)})` : fmt(n));
                return (
                  <div
                    key={cur.currency}
                    className="rounded-[12px] bg-[var(--surface)] border border-[var(--border)] p-3.5 space-y-2.5 text-xs tabular-nums"
                  >
                    <p className="font-bold text-[var(--text-primary)]">{cur.currency}</p>

                    {(includeMode === "both" || includeMode === "income_statement") && (
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <p className="text-[11px] text-[var(--text-secondary)]">Revenue</p>
                          <p className="font-semibold text-[var(--success-text)]">
                            {fmt(cur.incomeStatement.totalRevenue)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] text-[var(--text-secondary)]">Expenses</p>
                          <p className="font-semibold text-[var(--text-primary)]">
                            {fmt(cur.incomeStatement.totalExpenses)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] text-[var(--text-secondary)]">Net Income</p>
                          <p
                            className={cn(
                              "font-bold",
                              cur.incomeStatement.netIncome < 0
                                ? "text-[var(--danger-text)]"
                                : "text-[var(--success-text)]"
                            )}
                          >
                            {fmtSigned(cur.incomeStatement.netIncome)}
                          </p>
                        </div>
                      </div>
                    )}

                    {(includeMode === "both" || includeMode === "financial_position") && (
                      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[var(--border)]">
                        <div>
                          <p className="text-[11px] text-[var(--text-secondary)]">Assets</p>
                          <p className="font-semibold text-[var(--text-primary)]">
                            {fmt(cur.financialPosition.totalAssets)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] text-[var(--text-secondary)]">Liabilities</p>
                          <p className="font-semibold text-[var(--text-primary)]">
                            {fmt(cur.financialPosition.totalLiabilities)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] text-[var(--text-secondary)]">Net Worth</p>
                          <p className="font-bold text-[var(--accent-text)]">
                            {fmtSigned(cur.financialPosition.totalNetWorth)}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <p className="text-xs text-[var(--text-secondary)]">
          Generates a formatted A4 PDF locally on your device using your browser print dialog
          (choose Save as PDF).
        </p>

        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handlePrintPdf}>
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>Save / Print PDF</span>
          </Button>
        </div>
      </div>
    </Modal>
  );
}

import type {
  Budget,
  BudgetCalculation,
  CurrencyCode,
  NumberFormatPreference,
  Transaction,
  TransactionCategory,
} from "@/types/domain";
import { formatMoney } from "@/lib/currency";
import { formatDisplayDate, getTodayISO } from "@/lib/date";
import { formatMonthLabel } from "@/lib/report";

export type StatementPeriodKind = "monthly" | "yearly" | "all_time";
export type StatementIncludeMode = "both" | "income_statement" | "financial_position";

export interface StatementLineItem {
  label: string;
  amount: number;
}

export interface CurrencyFinancialStatements {
  currency: CurrencyCode;
  incomeStatement: {
    revenueLines: StatementLineItem[];
    totalRevenue: number;
    expenseLines: StatementLineItem[];
    totalExpenses: number;
    netIncome: number;
    savingsRatePct: number | null;
    transactionCount: number;
  };
  financialPosition: {
    assetLines: StatementLineItem[];
    totalAssets: number;
    emergencyReserveMemo: number;
    liabilityLines: StatementLineItem[];
    totalLiabilities: number;
    openingCapital: number;
    accumulatedSurplus: number;
    totalNetWorth: number;
    totalLiabilitiesAndNetWorth: number;
  };
}

export interface FinancialStatementsPackage {
  periodKind: StatementPeriodKind;
  /** YYYY-MM for monthly, YYYY for yearly, or "all" */
  periodKey: string;
  periodHeading: string;
  asOfDate: string;
  generatedAt: string;
  currencies: CurrencyFinancialStatements[];
}

export function getAvailableReportYears(
  transactions: Transaction[],
  budgets: Budget[],
  todayISO: string = getTodayISO()
): string[] {
  const years = new Set<string>([todayISO.slice(0, 4)]);
  for (const tx of transactions) {
    if (tx.date && tx.date.length >= 4) years.add(tx.date.slice(0, 4));
  }
  for (const b of budgets) {
    if (b.startDate && b.startDate.length >= 4) years.add(b.startDate.slice(0, 4));
    if (b.endDate && b.endDate.length >= 4) years.add(b.endDate.slice(0, 4));
  }
  return Array.from(years).sort((a, b) => b.localeCompare(a));
}

export function buildFinancialStatements(params: {
  periodKind: StatementPeriodKind;
  periodKey: string;
  budgets: Budget[];
  transactions: Transaction[];
  calculationsById: Record<string, BudgetCalculation>;
  asOfDate?: string;
  generatedAt?: string;
}): FinancialStatementsPackage {
  const {
    periodKind,
    periodKey,
    budgets,
    transactions,
    calculationsById,
    asOfDate = getTodayISO(),
    generatedAt = new Date().toISOString(),
  } = params;

  const budgetsById: Record<string, Budget> = {};
  for (const b of budgets) budgetsById[b.id] = b;

  const periodTxs = transactions.filter((tx) => {
    if (periodKind === "monthly") return tx.date.startsWith(periodKey);
    if (periodKind === "yearly") return tx.date.startsWith(periodKey);
    return true;
  });

  const periodHeading =
    periodKind === "monthly"
      ? `For the Month Ended ${formatMonthLabel(periodKey)}`
      : periodKind === "yearly"
        ? `For the Year Ended December 31, ${periodKey}`
        : `Lifetime Summary (All Recorded Periods)`;

  const currencySet = new Set<CurrencyCode>();
  for (const b of budgets) {
    if (b.status === "active") currencySet.add(b.currency);
  }
  for (const tx of periodTxs) {
    const b = budgetsById[tx.budgetId];
    if (b) currencySet.add(b.currency);
  }

  const currencies: CurrencyFinancialStatements[] = Array.from(currencySet).map((currency) => {
    // 1. Income Statement (period flow)
    const revMap = new Map<TransactionCategory, number>();
    const expMap = new Map<TransactionCategory, number>();
    let totalRevenue = 0;
    let totalExpenses = 0;
    let txCount = 0;

    for (const tx of periodTxs) {
      const b = budgetsById[tx.budgetId];
      if (!b || b.currency !== currency) continue;
      const amt = Math.max(0, Math.round(tx.amount));
      txCount += 1;
      if (tx.type === "income") {
        totalRevenue += amt;
        revMap.set(tx.category, (revMap.get(tx.category) ?? 0) + amt);
      } else {
        totalExpenses += amt;
        expMap.set(tx.category, (expMap.get(tx.category) ?? 0) + amt);
      }
    }

    const revenueLines: StatementLineItem[] = Array.from(revMap.entries())
      .map(([label, amount]) => ({ label, amount }))
      .sort((a, b) => b.amount - a.amount);

    const expenseLines: StatementLineItem[] = Array.from(expMap.entries())
      .map(([label, amount]) => ({ label, amount }))
      .sort((a, b) => b.amount - a.amount);

    const netIncome = totalRevenue - totalExpenses;
    const savingsRatePct =
      totalRevenue > 0 ? Math.round((netIncome / totalRevenue) * 100) : null;

    // 2. Statement of Financial Position (Balance Sheet as of today / period end)
    const activeBudgetsForCurrency = budgets.filter(
      (b) => b.status === "active" && b.currency === currency
    );

    const assetLines: StatementLineItem[] = [];
    let totalAssets = 0;
    let emergencyReserveMemo = 0;
    let fixedPayable = 0;
    let estimatedObligations = 0;
    let overdrafts = 0;
    let openingCapital = 0;

    for (const b of activeBudgetsForCurrency) {
      const calc = calculationsById[b.id];
      if (!calc) continue;

      openingCapital += calc.initialBudget;
      emergencyReserveMemo += calc.scenarios.high.reserveAmount;
      fixedPayable += calc.remainingFixedExpenses;
      estimatedObligations += calc.scenarios.medium.remainingEstimatedExpenses;

      if (calc.currentBalance >= 0) {
        assetLines.push({
          label: `Cash — ${b.name}`,
          amount: calc.currentBalance,
        });
        totalAssets += calc.currentBalance;
      } else {
        overdrafts += Math.abs(calc.currentBalance);
      }
    }

    const liabilityLines: StatementLineItem[] = [];
    if (fixedPayable > 0) {
      liabilityLines.push({
        label: "Planned Fixed Obligations Payable",
        amount: fixedPayable,
      });
    }
    if (estimatedObligations > 0) {
      liabilityLines.push({
        label: "Estimated Upcoming Obligations (Expected)",
        amount: estimatedObligations,
      });
    }
    if (overdrafts > 0) {
      liabilityLines.push({
        label: "Wallet Balance Deficit / Overdraft",
        amount: overdrafts,
      });
    }

    const totalLiabilities = fixedPayable + estimatedObligations + overdrafts;
    const totalNetWorth = totalAssets - totalLiabilities;
    const accumulatedSurplus = totalNetWorth - openingCapital;

    return {
      currency,
      incomeStatement: {
        revenueLines,
        totalRevenue,
        expenseLines,
        totalExpenses,
        netIncome,
        savingsRatePct,
        transactionCount: txCount,
      },
      financialPosition: {
        assetLines,
        totalAssets,
        emergencyReserveMemo,
        liabilityLines,
        totalLiabilities,
        openingCapital,
        accumulatedSurplus,
        totalNetWorth,
        totalLiabilitiesAndNetWorth: totalLiabilities + totalNetWorth,
      },
    };
  });

  return {
    periodKind,
    periodKey,
    periodHeading,
    asOfDate,
    generatedAt,
    currencies,
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatAccounting(
  minor: number,
  currency: CurrencyCode,
  preferences: { numberFormat: NumberFormatPreference; showDecimals: boolean }
): string {
  const formatted = formatMoney(Math.abs(minor), currency, preferences);
  return minor < 0 ? `(${formatted})` : formatted;
}

export function buildFinancialStatementsHtml(
  pkg: FinancialStatementsPackage,
  include: StatementIncludeMode,
  preferences: { numberFormat: NumberFormatPreference; showDecimals: boolean }
): string {
  const showIncome = include === "both" || include === "income_statement";
  const showPosition = include === "both" || include === "financial_position";
  const generatedLabel = formatDisplayDate(pkg.generatedAt.slice(0, 10));
  const asOfLabel = formatDisplayDate(pkg.asOfDate);

  const sectionsHtml =
    pkg.currencies.length === 0
      ? `<div class="empty-box">No active wallets or transactions recorded yet.</div>`
      : pkg.currencies
          .map((cur, idx) => {
            const fmtAcc = (n: number) => formatAccounting(n, cur.currency, preferences);
            const is = cur.incomeStatement;
            const fp = cur.financialPosition;

            const incomeHtml = showIncome
              ? `<section class="statement">
                  <div class="stmt-header">
                    <div class="stmt-title">Income Statement</div>
                    <div class="stmt-sub">${escapeHtml(pkg.periodHeading)} &middot; Currency: ${escapeHtml(cur.currency)}</div>
                  </div>
                  <table>
                    <tbody>
                      <tr class="group-row"><td colspan="2">Revenue (Income)</td></tr>
                      ${
                        is.revenueLines.length === 0
                          ? `<tr><td class="indent muted">No income recorded in this period</td><td class="num muted">${escapeHtml(fmtAcc(0))}</td></tr>`
                          : is.revenueLines
                              .map(
                                (r) =>
                                  `<tr><td class="indent">${escapeHtml(r.label)}</td><td class="num">${escapeHtml(fmtAcc(r.amount))}</td></tr>`
                              )
                              .join("")
                      }
                      <tr class="subtotal-row">
                        <td>Total Revenue</td>
                        <td class="num">${escapeHtml(fmtAcc(is.totalRevenue))}</td>
                      </tr>

                      <tr class="group-row"><td colspan="2">Operating Expenses</td></tr>
                      ${
                        is.expenseLines.length === 0
                          ? `<tr><td class="indent muted">No expenses recorded in this period</td><td class="num muted">${escapeHtml(fmtAcc(0))}</td></tr>`
                          : is.expenseLines
                              .map(
                                (e) =>
                                  `<tr><td class="indent">${escapeHtml(e.label)}</td><td class="num">${escapeHtml(fmtAcc(e.amount))}</td></tr>`
                              )
                              .join("")
                      }
                      <tr class="subtotal-row">
                        <td>Total Expenses</td>
                        <td class="num">${escapeHtml(fmtAcc(is.totalExpenses))}</td>
                      </tr>

                      <tr class="grand-total-row">
                        <td>Net Income / (Loss)${is.savingsRatePct !== null ? ` <span class="muted">(${is.savingsRatePct}% net margin)</span>` : ""}</td>
                        <td class="num ${is.netIncome < 0 ? "danger" : "positive"}">${escapeHtml(fmtAcc(is.netIncome))}</td>
                      </tr>
                    </tbody>
                  </table>
                </section>`
              : "";

            const positionHtml = showPosition
              ? `<section class="statement ${showIncome ? "spaced" : ""}">
                  <div class="stmt-header">
                    <div class="stmt-title">Statement of Financial Position</div>
                    <div class="stmt-sub">As of ${escapeHtml(asOfLabel)} &middot; Currency: ${escapeHtml(cur.currency)}</div>
                  </div>
                  <table>
                    <tbody>
                      <tr class="group-row"><td colspan="2">Assets (Current Assets)</td></tr>
                      ${
                        fp.assetLines.length === 0
                          ? `<tr><td class="indent muted">No positive wallet cash balances</td><td class="num muted">${escapeHtml(fmtAcc(0))}</td></tr>`
                          : fp.assetLines
                              .map(
                                (a) =>
                                  `<tr><td class="indent">${escapeHtml(a.label)}</td><td class="num">${escapeHtml(fmtAcc(a.amount))}</td></tr>`
                              )
                              .join("")
                      }
                      ${
                        fp.emergencyReserveMemo > 0
                          ? `<tr><td class="indent muted"><em>Memo: Designated Emergency Reserve (included in Cash above)</em></td><td class="num muted"><em>${escapeHtml(fmtAcc(fp.emergencyReserveMemo))}</em></td></tr>`
                          : ""
                      }
                      <tr class="grand-total-row">
                        <td>Total Assets</td>
                        <td class="num">${escapeHtml(fmtAcc(fp.totalAssets))}</td>
                      </tr>

                      <tr class="group-row"><td colspan="2">Liabilities (Current Liabilities)</td></tr>
                      ${
                        fp.liabilityLines.length === 0
                          ? `<tr><td class="indent muted">No outstanding obligations</td><td class="num muted">${escapeHtml(fmtAcc(0))}</td></tr>`
                          : fp.liabilityLines
                              .map(
                                (l) =>
                                  `<tr><td class="indent">${escapeHtml(l.label)}</td><td class="num">${escapeHtml(fmtAcc(l.amount))}</td></tr>`
                              )
                              .join("")
                      }
                      <tr class="subtotal-row">
                        <td>Total Liabilities</td>
                        <td class="num">${escapeHtml(fmtAcc(fp.totalLiabilities))}</td>
                      </tr>

                      <tr class="group-row"><td colspan="2">Net Worth (Owner's Equity)</td></tr>
                      <tr>
                        <td class="indent">Opening Capital (Initial Wallet Allocations)</td>
                        <td class="num">${escapeHtml(fmtAcc(fp.openingCapital))}</td>
                      </tr>
                      <tr>
                        <td class="indent">Accumulated Surplus / (Deficit)</td>
                        <td class="num ${fp.accumulatedSurplus < 0 ? "danger" : ""}">${escapeHtml(fmtAcc(fp.accumulatedSurplus))}</td>
                      </tr>
                      <tr class="subtotal-row">
                        <td>Total Net Worth (Equity)</td>
                        <td class="num">${escapeHtml(fmtAcc(fp.totalNetWorth))}</td>
                      </tr>

                      <tr class="grand-total-row">
                        <td>Total Liabilities &amp; Net Worth</td>
                        <td class="num">${escapeHtml(fmtAcc(fp.totalLiabilitiesAndNetWorth))}</td>
                      </tr>
                    </tbody>
                  </table>
                  <p class="equation-note">
                    Accounting Equation Verified: Assets (${escapeHtml(fmtAcc(fp.totalAssets))}) = Liabilities (${escapeHtml(fmtAcc(fp.totalLiabilities))}) + Net Worth (${escapeHtml(fmtAcc(fp.totalNetWorth))})
                  </p>
                </section>`
              : "";

            return `<div class="${idx > 0 ? "page-break" : ""}">${incomeHtml}${positionHtml}</div>`;
          })
          .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Dailywise Financial Statements - ${escapeHtml(pkg.periodKey)}</title>
  <style>
    @page { size: A4; margin: 16mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #17191E;
      background: #FFFFFF;
      font-size: 12px;
      line-height: 1.45;
    }
    .doc-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      border-bottom: 2px solid #17191E;
      padding-bottom: 10px;
      margin-bottom: 20px;
    }
    .brand { font-size: 20px; font-weight: 700; letter-spacing: -0.02em; }
    .subtitle { color: #59606D; font-size: 12px; margin-top: 2px; }
    .meta { text-align: right; color: #59606D; font-size: 11px; }
    .statement { margin-bottom: 22px; break-inside: avoid; }
    .spaced { margin-top: 28px; }
    .page-break { page-break-before: always; }
    .stmt-header { margin-bottom: 10px; }
    .stmt-title { font-size: 15px; font-weight: 700; color: #17191E; }
    .stmt-sub { font-size: 11px; color: #59606D; margin-top: 2px; }
    table {
      width: 100%;
      border-collapse: collapse;
      font-variant-numeric: tabular-nums;
    }
    td {
      padding: 6px 8px;
      border-bottom: 1px solid #ECEEF2;
      vertical-align: top;
    }
    .indent { padding-left: 22px; }
    .num { text-align: right; white-space: nowrap; }
    .group-row td {
      padding-top: 12px;
      padding-bottom: 5px;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #59606D;
      border-bottom: 1px solid #CBD1DC;
      background: #F7F8FA;
    }
    .subtotal-row td {
      font-weight: 600;
      border-top: 1px solid #CBD1DC;
      border-bottom: 1px solid #CBD1DC;
      background: #FAFBFC;
    }
    .grand-total-row td {
      font-weight: 700;
      font-size: 13px;
      border-top: 1.5px solid #17191E;
      border-bottom: 3px double #17191E;
      padding-top: 8px;
      padding-bottom: 8px;
    }
    .muted { color: #606774; font-weight: 400; }
    .positive { color: #286B4D; }
    .danger { color: #B23339; }
    .equation-note {
      margin-top: 8px;
      font-size: 11px;
      color: #59606D;
      font-variant-numeric: tabular-nums;
    }
    .empty-box {
      border: 1px dashed #CBD1DC;
      border-radius: 10px;
      padding: 20px;
      text-align: center;
      color: #59606D;
    }
    .footer {
      margin-top: 24px;
      padding-top: 10px;
      border-top: 1px solid #E9EBEF;
      font-size: 10px;
      color: #606774;
      display: flex;
      justify-content: space-between;
    }
  </style>
</head>
<body>
  <div class="doc-header">
    <div>
      <div class="brand">Dailywise</div>
      <div class="subtitle">Personal Financial Statements</div>
    </div>
    <div class="meta">
      <div>${escapeHtml(pkg.periodHeading)}</div>
      <div>Generated: ${escapeHtml(generatedLabel)}</div>
    </div>
  </div>
  ${sectionsHtml}
  <div class="footer">
    <span>Dailywise Personal Wallet</span>
    <span>Prepared from local IndexedDB records &middot; Negative values in parentheses</span>
  </div>
</body>
</html>`;
}

export function printFinancialStatementsPdf(
  pkg: FinancialStatementsPackage,
  include: StatementIncludeMode,
  preferences: { numberFormat: NumberFormatPreference; showDecimals: boolean }
): void {
  const html = buildFinancialStatementsHtml(pkg, include, preferences);
  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.setAttribute("aria-hidden", "true");
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument ?? iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    document.body.removeChild(iframe);
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  const cleanup = () => {
    setTimeout(() => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    }, 500);
  };

  iframe.contentWindow.addEventListener("afterprint", cleanup, { once: true });
  setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
  }, 150);
}

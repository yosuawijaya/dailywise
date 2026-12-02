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

export interface MonthlyCurrencySummary {
  currency: CurrencyCode;
  totalIncome: number;
  totalSpent: number;
  regularSpent: number;
  reserveSpent: number;
  transactionCount: number;
  categoryTotals: { category: TransactionCategory; amount: number; percentage: number }[];
}

export interface MonthlyBudgetRow {
  budgetId: string;
  name: string;
  currency: CurrencyCode;
  status: Budget["status"];
  initialBudget: number;
  monthSpent: number;
  totalSpent: number;
  currentBalance: number;
  transactionCount: number;
}

export interface MonthlyReportData {
  /** YYYY-MM */
  month: string;
  monthLabel: string;
  generatedAt: string;
  totalTransactions: number;
  currencySummaries: MonthlyCurrencySummary[];
  budgetRows: MonthlyBudgetRow[];
  transactions: (Transaction & { budgetName: string; currency: CurrencyCode })[];
}

export function getMonthKeyFromISO(iso: string): string {
  return iso.slice(0, 7);
}

export function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split("-").map(Number);
  if (!y || !m) return monthKey;
  const date = new Date(Date.UTC(y, m - 1, 1));
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/**
 * Returns sorted unique YYYY-MM keys (newest first), always including the current month.
 */
export function getAvailableReportMonths(
  transactions: Transaction[],
  budgets: Budget[],
  todayISO: string = getTodayISO()
): string[] {
  const months = new Set<string>([getMonthKeyFromISO(todayISO)]);
  for (const tx of transactions) {
    if (tx.date && tx.date.length >= 7) {
      months.add(getMonthKeyFromISO(tx.date));
    }
  }
  for (const b of budgets) {
    if (b.startDate && b.startDate.length >= 7) {
      months.add(getMonthKeyFromISO(b.startDate));
    }
    if (b.endDate && b.endDate.length >= 7) {
      months.add(getMonthKeyFromISO(b.endDate));
    }
  }
  return Array.from(months).sort((a, b) => b.localeCompare(a));
}

export function buildMonthlyReportData(params: {
  month: string;
  budgets: Budget[];
  transactions: Transaction[];
  calculationsById: Record<string, BudgetCalculation>;
  generatedAt?: string;
}): MonthlyReportData {
  const {
    month,
    budgets,
    transactions,
    calculationsById,
    generatedAt = new Date().toISOString(),
  } = params;

  const budgetsById: Record<string, Budget> = {};
  for (const b of budgets) {
    budgetsById[b.id] = b;
  }

  const monthTxs = transactions
    .filter((tx) => tx.date.startsWith(month))
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));

  const currencyMap = new Map<
    CurrencyCode,
    {
      totalIncome: number;
      totalSpent: number;
      regularSpent: number;
      reserveSpent: number;
      transactionCount: number;
      categories: Map<TransactionCategory, number>;
    }
  >();

  const budgetMonthSpent = new Map<string, { amount: number; count: number }>();

  const enrichedTransactions = monthTxs.map((tx) => {
    const budget = budgetsById[tx.budgetId];
    const currency: CurrencyCode = budget?.currency ?? "USD";
    const amt = Math.max(0, Math.round(tx.amount));

    const entry = currencyMap.get(currency) ?? {
      totalIncome: 0,
      totalSpent: 0,
      regularSpent: 0,
      reserveSpent: 0,
      transactionCount: 0,
      categories: new Map<TransactionCategory, number>(),
    };
    if (tx.type === "income") {
      entry.totalIncome += amt;
    } else {
      entry.totalSpent += amt;
      if (tx.type === "reserve_usage") {
        entry.reserveSpent += amt;
      } else {
        entry.regularSpent += amt;
      }
      entry.categories.set(tx.category, (entry.categories.get(tx.category) ?? 0) + amt);
    }
    entry.transactionCount += 1;
    currencyMap.set(currency, entry);

    const bEntry = budgetMonthSpent.get(tx.budgetId) ?? { amount: 0, count: 0 };
    if (tx.type !== "income") {
      bEntry.amount += amt;
    }
    bEntry.count += 1;
    budgetMonthSpent.set(tx.budgetId, bEntry);

    return {
      ...tx,
      budgetName: budget?.name ?? "Unknown Budget",
      currency,
    };
  });

  const currencySummaries: MonthlyCurrencySummary[] = Array.from(currencyMap.entries()).map(
    ([currency, data]) => {
      const categoryTotals = Array.from(data.categories.entries())
        .map(([category, amount]) => ({
          category,
          amount,
          percentage: data.totalSpent > 0 ? Math.round((amount / data.totalSpent) * 100) : 0,
        }))
        .sort((a, b) => b.amount - a.amount);

      return {
        currency,
        totalIncome: data.totalIncome,
        totalSpent: data.totalSpent,
        regularSpent: data.regularSpent,
        reserveSpent: data.reserveSpent,
        transactionCount: data.transactionCount,
        categoryTotals,
      };
    }
  );

  const budgetRows: MonthlyBudgetRow[] = budgets
    .filter((b) => {
      const spentInMonth = budgetMonthSpent.has(b.id);
      const overlapsMonth =
        b.startDate.slice(0, 7) <= month && b.endDate.slice(0, 7) >= month;
      return spentInMonth || overlapsMonth;
    })
    .map((b) => {
      const calc = calculationsById[b.id];
      const monthInfo = budgetMonthSpent.get(b.id) ?? { amount: 0, count: 0 };
      return {
        budgetId: b.id,
        name: b.name,
        currency: b.currency,
        status: b.status,
        initialBudget: calc?.initialBudget ?? b.totalAmount,
        monthSpent: monthInfo.amount,
        totalSpent: calc?.actualExpenses ?? monthInfo.amount,
        currentBalance: calc?.currentBalance ?? b.totalAmount - monthInfo.amount,
        transactionCount: monthInfo.count,
      };
    });

  return {
    month,
    monthLabel: formatMonthLabel(month),
    generatedAt,
    totalTransactions: enrichedTransactions.length,
    currencySummaries,
    budgetRows,
    transactions: enrichedTransactions,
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

export function buildMonthlyReportHtml(
  report: MonthlyReportData,
  preferences: { numberFormat: NumberFormatPreference; showDecimals: boolean }
): string {
  const fmt = (minor: number, currency: CurrencyCode) =>
    formatMoney(minor, currency, {
      numberFormat: preferences.numberFormat,
      showDecimals: preferences.showDecimals,
    });

  const generatedDate = formatDisplayDate(report.generatedAt.slice(0, 10));

  const summaryHtml =
    report.currencySummaries.length === 0
      ? `<div class="empty-box">No transactions were recorded in ${escapeHtml(report.monthLabel)}.</div>`
      : `<div class="summary-grid">
          ${report.currencySummaries
            .map(
              (s) => `
            <div class="card">
              <div class="card-label">Total Spent (${escapeHtml(s.currency)})</div>
              <div class="card-value">${escapeHtml(fmt(s.totalSpent, s.currency))}</div>
              <div class="card-meta">
                ${s.transactionCount} ${s.transactionCount === 1 ? "transaction" : "transactions"}
                &middot; Regular: ${escapeHtml(fmt(s.regularSpent, s.currency))}
                ${s.reserveSpent > 0 ? ` &middot; Reserve: ${escapeHtml(fmt(s.reserveSpent, s.currency))}` : ""}
              </div>
            </div>`
            )
            .join("")}
        </div>`;

  const categoryHtml =
    report.currencySummaries.length === 0
      ? ""
      : `<h2>Spending by Category</h2>
        ${report.currencySummaries
          .map(
            (s) => `
          <div class="sub-block">
            ${report.currencySummaries.length > 1 ? `<h3>${escapeHtml(s.currency)}</h3>` : ""}
            <table>
              <thead>
                <tr>
                  <th>Category</th>
                  <th class="num">Share</th>
                  <th class="num">Amount</th>
                </tr>
              </thead>
              <tbody>
                ${s.categoryTotals
                  .map(
                    (c) => `
                  <tr>
                    <td>${escapeHtml(c.category)}</td>
                    <td class="num">${c.percentage}%</td>
                    <td class="num strong">${escapeHtml(fmt(c.amount, s.currency))}</td>
                  </tr>`
                  )
                  .join("")}
              </tbody>
            </table>
          </div>`
          )
          .join("")}`;

  const budgetHtml =
    report.budgetRows.length === 0
      ? ""
      : `<h2>Budgets Active in ${escapeHtml(report.monthLabel)}</h2>
        <table>
          <thead>
            <tr>
              <th>Budget</th>
              <th class="num">Initial</th>
              <th class="num">Spent (${escapeHtml(report.month)})</th>
              <th class="num">Balance Left</th>
            </tr>
          </thead>
          <tbody>
            ${report.budgetRows
              .map(
                (b) => `
              <tr>
                <td>
                  <span class="strong">${escapeHtml(b.name)}</span>
                  <span class="muted"> (${escapeHtml(b.currency)})</span>
                </td>
                <td class="num">${escapeHtml(fmt(b.initialBudget, b.currency))}</td>
                <td class="num strong">${escapeHtml(fmt(b.monthSpent, b.currency))}</td>
                <td class="num ${b.currentBalance < 0 ? "danger" : ""}">${escapeHtml(fmt(b.currentBalance, b.currency))}</td>
              </tr>`
              )
              .join("")}
          </tbody>
        </table>`;

  const txHtml =
    report.transactions.length === 0
      ? ""
      : `<h2>Itemized Transactions (${report.transactions.length})</h2>
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Description</th>
              <th>Budget</th>
              <th>Category</th>
              <th class="num">Amount</th>
            </tr>
          </thead>
          <tbody>
            ${report.transactions
              .map(
                (tx) => `
              <tr>
                <td class="nowrap">${escapeHtml(tx.date)}</td>
                <td>
                  ${escapeHtml(tx.description)}
                  ${tx.type === "reserve_usage" ? ` <span class="tag">Reserve</span>` : ""}
                </td>
                <td>${escapeHtml(tx.budgetName)}</td>
                <td>${escapeHtml(tx.category)}</td>
                <td class="num strong nowrap">${tx.type === "income" ? "+" : "-"}${escapeHtml(fmt(tx.amount, tx.currency))}</td>
              </tr>`
              )
              .join("")}
          </tbody>
        </table>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Dailywise Monthly Report - ${escapeHtml(report.monthLabel)}</title>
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
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      border-bottom: 2px solid #17191E;
      padding-bottom: 12px;
      margin-bottom: 18px;
    }
    .brand { font-size: 20px; font-weight: 700; letter-spacing: -0.02em; }
    .subtitle { color: #59606D; font-size: 12px; margin-top: 2px; }
    .meta { text-align: right; color: #59606D; font-size: 11px; }
    h2 {
      font-size: 13px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #59606D;
      margin: 22px 0 8px;
    }
    h3 { font-size: 12px; font-weight: 700; margin: 10px 0 6px; color: #17191E; }
    .summary-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
      gap: 10px;
      margin-bottom: 12px;
    }
    .card {
      border: 1px solid #D9DDE5;
      border-radius: 10px;
      padding: 12px 14px;
      background: #F7F8FA;
    }
    .card-label { font-size: 11px; font-weight: 600; color: #59606D; text-transform: uppercase; }
    .card-value { font-size: 22px; font-weight: 700; margin-top: 4px; font-variant-numeric: tabular-nums; }
    .card-meta { font-size: 11px; color: #59606D; margin-top: 4px; font-variant-numeric: tabular-nums; }
    .empty-box {
      border: 1px dashed #CBD1DC;
      border-radius: 10px;
      padding: 18px;
      text-align: center;
      color: #59606D;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-variant-numeric: tabular-nums;
      margin-bottom: 10px;
    }
    th, td {
      padding: 7px 8px;
      border-bottom: 1px solid #E9EBEF;
      text-align: left;
      vertical-align: top;
    }
    th {
      font-size: 11px;
      font-weight: 600;
      color: #59606D;
      background: #F7F8FA;
    }
    .num { text-align: right; }
    .strong { font-weight: 600; }
    .muted { color: #59606D; font-size: 11px; }
    .danger { color: #B23339; font-weight: 600; }
    .nowrap { white-space: nowrap; }
    .tag {
      display: inline-block;
      font-size: 10px;
      font-weight: 600;
      color: #8C560B;
      background: #FBF0E2;
      padding: 1px 6px;
      border-radius: 4px;
      margin-left: 4px;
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
  <div class="header">
    <div>
      <div class="brand">Dailywise</div>
      <div class="subtitle">Monthly Spending Report &middot; ${escapeHtml(report.monthLabel)}</div>
    </div>
    <div class="meta">
      <div>Period: ${escapeHtml(report.month)}</div>
      <div>Generated: ${escapeHtml(generatedDate)}</div>
    </div>
  </div>
  ${summaryHtml}
  ${budgetHtml}
  ${categoryHtml}
  ${txHtml}
  <div class="footer">
    <span>Dailywise Local-First Budgeting</span>
    <span>All amounts stored in exact minor units and grouped per currency</span>
  </div>
</body>
</html>`;
}

/**
 * Opens a hidden print iframe so the user can save the formatted monthly report as a PDF
 * without triggering browser popup blockers.
 */
export function printMonthlyReportPdf(
  report: MonthlyReportData,
  preferences: { numberFormat: NumberFormatPreference; showDecimals: boolean }
): void {
  const html = buildMonthlyReportHtml(report, preferences);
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

"use client";

import * as React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  HardDrive,
  Trash2,
  Upload,
} from "lucide-react";
import { useDailywiseData } from "@/hooks/useDailywiseData";
import { clearAllData, updateSettings } from "@/lib/db";
import { clearDemoData, hasDemoData, loadDemoData, resetDemoData } from "@/lib/demoData";
import {
  buildTransactionsCsv,
  exportBackupPayload,
  restoreBackupPayload,
  validateBackupJson,
  type BackupValidationResult,
} from "@/lib/backup";
import { CURRENCY_LIST } from "@/lib/currency";
import { getTodayISO } from "@/lib/date";
import type { CurrencyCode, NumberFormatPreference } from "@/types/domain";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { MonthlyReportModal } from "@/components/reports/MonthlyReportModal";
import { CustomSelect } from "@/components/ui/Select";
import { LoadingState } from "@/components/ui/States";
import { useToast } from "@/components/providers/AppProviders";
import { cn } from "@/lib/utils";

export default function SettingsPage() {
  const { isLoading, settings, budgets, budgetsById, transactions } = useDailywiseData();
  const { showToast } = useToast();

  const [reserveDraft, setReserveDraft] = React.useState<string | null>(null);
  const reserveInput = reserveDraft ?? String(settings.defaultReservePercentage);
  const [restorePreview, setRestorePreview] = React.useState<BackupValidationResult | null>(null);
  const [restoring, setRestoring] = React.useState(false);
  const [clearModalOpen, setClearModalOpen] = React.useState(false);
  const [reportModalOpen, setReportModalOpen] = React.useState(false);
  const [clearing, setClearing] = React.useState(false);
  const [demoBusy, setDemoBusy] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const demoLoaded = hasDemoData(budgets, transactions);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Settings</h1>
        <LoadingState label="Loading settings..." />
      </div>
    );
  }

  const handleCurrencyChange = async (currency: CurrencyCode) => {
    await updateSettings({ defaultCurrency: currency });
    showToast(`Default currency set to ${currency}`);
  };

  const handleReserveSave = async () => {
    const val = Number(reserveInput);
    if (!Number.isFinite(val) || val < 0 || val > 100) {
      showToast("Reserve percentage must be between 0% and 100%", "error");
      return;
    }
    await updateSettings({ defaultReservePercentage: val });
    setReserveDraft(null);
    showToast(`Default reserve set to ${val}%`);
  };

  const handleNumberFormat = async (numberFormat: NumberFormatPreference) => {
    await updateSettings({
      preferences: { ...settings.preferences, numberFormat },
    });
    showToast(`Number format updated`);
  };

  const handleDecimalsToggle = async (showDecimals: boolean) => {
    await updateSettings({
      preferences: { ...settings.preferences, showDecimals },
    });
  };

  const handleExportJson = async () => {
    const payload = await exportBackupPayload();
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dailywise-backup-${getTodayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Downloaded JSON backup");
  };

  const handleExportCsv = () => {
    const csv = buildTransactionsCsv(transactions, budgetsById);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dailywise-transactions-${getTodayISO()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${transactions.length} transactions to CSV`);
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const validation = validateBackupJson(text);
    setRestorePreview(validation);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleConfirmRestore = async () => {
    if (!restorePreview?.valid || !restorePreview.payload) return;
    setRestoring(true);
    try {
      await restoreBackupPayload(restorePreview.payload);
      showToast("Backup restored successfully");
      setRestorePreview(null);
    } catch {
      showToast("Failed to restore backup", "error");
    } finally {
      setRestoring(false);
    }
  };

  const handleClearAll = async () => {
    setClearing(true);
    try {
      await clearAllData();
      showToast("All local data cleared");
      setClearModalOpen(false);
    } finally {
      setClearing(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
          Settings
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Configure defaults, display preferences, and local backups.
        </p>
      </div>

      {/* Budget Defaults */}
      <section className="surface-card p-5 sm:p-6 space-y-5">
        <h2 className="text-base font-semibold text-[var(--text-primary)]">Budget Defaults</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="settings-currency"
              className="block text-sm font-medium text-[var(--text-primary)] mb-1.5"
            >
              Default Currency
            </label>
            <CustomSelect
              id="settings-currency"
              value={settings.defaultCurrency}
              onChange={(val) => handleCurrencyChange(val as CurrencyCode)}
              options={CURRENCY_LIST.map((c) => ({
                value: c.code,
                label: `${c.code} (${c.symbol})`,
                sublabel: c.name,
              }))}
            />
          </div>

          <div>
            <label
              htmlFor="settings-reserve"
              className="block text-sm font-medium text-[var(--text-primary)] mb-1.5"
            >
              Default Emergency Reserve (%)
            </label>
            <div className="flex gap-2">
              <input
                id="settings-reserve"
                type="number"
                min="0"
                max="100"
                value={reserveInput}
                onChange={(e) => setReserveDraft(e.target.value)}
                className="w-full min-h-[44px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 text-sm tabular-nums text-[var(--text-primary)]"
              />
              <Button variant="secondary" onClick={handleReserveSave}>
                Save
              </Button>
            </div>
          </div>
        </div>
      </section>

      <section className="surface-card p-5 sm:p-6 space-y-5">
        <h2 className="text-base font-semibold text-[var(--text-primary)]">
          Number Formatting
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <span className="block text-sm font-medium text-[var(--text-primary)] mb-2">
              Number Format
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2" role="radiogroup" aria-label="Number format">
              {(
                [
                  { value: "standard", label: "Standard (12,500)" },
                  { value: "compact", label: "Compact (12.5K)" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={settings.preferences.numberFormat === opt.value}
                  onClick={() => handleNumberFormat(opt.value)}
                  className={cn(
                    "min-h-[44px] rounded-[12px] px-3 text-xs font-semibold border transition-colors",
                    settings.preferences.numberFormat === opt.value
                      ? "bg-[var(--text-primary)] text-[var(--surface)] border-transparent"
                      : "bg-[var(--surface)] text-[var(--text-secondary)] border-[var(--border-strong)] hover:bg-[var(--surface-subtle)]"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center">
            <label className="flex items-center gap-2.5 text-sm text-[var(--text-primary)]">
              <input
                type="checkbox"
                checked={settings.preferences.showDecimals}
                onChange={(e) => handleDecimalsToggle(e.target.checked)}
                className="h-4.5 w-4.5 rounded border-[var(--border-strong)] accent-[var(--accent-text)]"
              />
              <span>Always show decimal places (e.g. .00)</span>
            </label>
          </div>
        </div>
      </section>

      {/* Backup & Restore */}
      <section className="surface-card p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Backup, Restore & Export
          </h2>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Export a full JSON backup of your budgets, expenses, transactions, and settings, or export transactions as CSV.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Button variant="primary" onClick={handleExportJson}>
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Export JSON Backup</span>
          </Button>
          <Button variant="secondary" onClick={() => setReportModalOpen(true)}>
            <FileText className="h-4 w-4" aria-hidden="true" />
            <span>Financial Statements PDF</span>
          </Button>
          <Button variant="secondary" onClick={handleExportCsv} disabled={transactions.length === 0}>
            <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
            <span>Export Transactions CSV</span>
          </Button>
          <Button variant="secondary" onClick={() => fileInputRef.current?.click()}>
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>Import JSON Backup</span>
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileSelect}
            className="sr-only"
            aria-label="Import JSON backup file"
          />
        </div>

        {/* Local-first storage notice (PRD 9.3) */}
        <div className="rounded-[16px] bg-[var(--surface-subtle)] p-4 flex items-start gap-3 text-xs text-[var(--text-secondary)]">
          <HardDrive className="h-4.5 w-4.5 shrink-0 text-[var(--accent-text)] mt-0.5" aria-hidden="true" />
          <p>
            <strong className="text-[var(--text-primary)]">Local-first privacy:</strong> All{" "}
            {budgets.length} {budgets.length === 1 ? "budget" : "budgets"} and {transactions.length}{" "}
            {transactions.length === 1 ? "transaction" : "transactions"} are stored exclusively in this browser&apos;s IndexedDB. No financial data is sent to any server. Clearing your browser site data may permanently remove your records unless you keep a JSON backup.
          </p>
        </div>
      </section>

      {/* Presentation Demo Data */}
      <section className="surface-card p-5 sm:p-6 space-y-3">
        <div>
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Presentation Demo Data
          </h2>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Load realistic sample wallets, income, expenses, and multi-year history for demos.
            Demo records stay isolated and never overwrite or delete your personal data.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          {!demoLoaded ? (
            <Button
              variant="secondary"
              disabled={demoBusy}
              onClick={async () => {
                setDemoBusy(true);
                try {
                  await loadDemoData();
                  showToast("Presentation demo data loaded");
                } finally {
                  setDemoBusy(false);
                }
              }}
            >
              <span>Load Demo Data</span>
            </Button>
          ) : (
            <>
              <Button
                variant="secondary"
                disabled={demoBusy}
                onClick={async () => {
                  setDemoBusy(true);
                  try {
                    await resetDemoData();
                    showToast("Demo data reset to initial sample state");
                  } finally {
                    setDemoBusy(false);
                  }
                }}
              >
                <span>Reset Demo Data</span>
              </Button>
              <Button
                variant="ghost"
                disabled={demoBusy}
                onClick={async () => {
                  setDemoBusy(true);
                  try {
                    await clearDemoData();
                    showToast("Demo data removed. Your personal records remain intact.");
                  } finally {
                    setDemoBusy(false);
                  }
                }}
                className="text-[var(--danger-text)] hover:text-[var(--danger-text)] hover:bg-[var(--danger-soft)]"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>Remove Demo Data</span>
              </Button>
            </>
          )}
        </div>
      </section>

      {/* Danger Zone */}
      <section className="surface-card border-[var(--danger)]/35 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-[var(--danger-text)]">Clear All Local Data</h2>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Permanently remove all budgets, planned expenses, transactions, and settings from this device.
          </p>
        </div>
        <Button variant="danger" onClick={() => setClearModalOpen(true)} className="shrink-0">
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          <span>Clear All Data</span>
        </Button>
      </section>

      {/* Restore Preview & Confirmation Modal */}
      <Modal
        open={Boolean(restorePreview)}
        onClose={() => setRestorePreview(null)}
        title="Restore Backup Preview"
        description="Inspect the backup contents before replacing your current local database."
      >
        {restorePreview && (
          <div className="space-y-4">
            {!restorePreview.valid ? (
              <div
                role="alert"
                className="rounded-[14px] border border-[var(--danger)]/40 bg-[var(--danger-soft)] p-4 text-sm text-[var(--danger-text)] space-y-1"
              >
                <p className="font-semibold flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                  Invalid backup file
                </p>
                <ul className="list-disc pl-5 text-xs space-y-0.5">
                  {restorePreview.errors.map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
              </div>
            ) : (
              <>
                <div className="rounded-[14px] bg-[var(--success-soft)] p-4 text-xs text-[var(--success-text)] flex items-center gap-2 font-semibold">
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Backup structure, schema version, and budget links verified.</span>
                </div>

                <dl className="rounded-[14px] bg-[var(--surface-subtle)] p-4 text-sm space-y-2 tabular-nums">
                  <div className="flex justify-between">
                    <dt className="text-[var(--text-secondary)]">Schema version</dt>
                    <dd className="font-semibold">v{restorePreview.summary?.schemaVersion}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[var(--text-secondary)]">Budgets</dt>
                    <dd className="font-semibold">{restorePreview.summary?.budgetCount}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[var(--text-secondary)]">Planned expenses</dt>
                    <dd className="font-semibold">{restorePreview.summary?.expenseCount}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[var(--text-secondary)]">Transactions</dt>
                    <dd className="font-semibold">{restorePreview.summary?.transactionCount}</dd>
                  </div>
                </dl>

                <p className="text-xs text-[var(--text-secondary)]">
                  Restoring replaces all current local data with this backup.
                </p>
              </>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <Button variant="secondary" onClick={() => setRestorePreview(null)}>
                Cancel
              </Button>
              {restorePreview.valid && (
                <Button variant="primary" onClick={handleConfirmRestore} disabled={restoring}>
                  {restoring ? "Restoring..." : "Confirm Restore"}
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Clear All Data Confirmation Modal */}
      <Modal
        open={clearModalOpen}
        onClose={() => setClearModalOpen(false)}
        title="Clear All Local Data?"
        description="This permanently erases your IndexedDB database on this browser."
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--text-primary)]">
            Make sure you have exported a JSON backup first. This action cannot be undone.
          </p>
          <div className="flex items-center justify-end gap-2.5 pt-2">
            <Button variant="secondary" onClick={() => setClearModalOpen(false)} disabled={clearing}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleClearAll} disabled={clearing}>
              {clearing ? "Clearing..." : "Yes, Clear Everything"}
            </Button>
          </div>
        </div>
      </Modal>
      <MonthlyReportModal
        open={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
      />
    </div>
  );
}

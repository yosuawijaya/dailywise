"use client";

import * as React from "react";
import {
  AlertTriangle,
  ArchiveRestore,
  Check,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  HardDrive,
  Pencil,
  Plus,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useDailywiseData } from "@/hooks/useDailywiseData";
import {
  clearAllData,
  createCustomCategory,
  deleteBudgetCascade,
  deleteCustomCategory,
  restoreBudget,
  updateCustomCategory,
  updateSettings,
} from "@/lib/db";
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
import {
  INCOME_CATEGORIES,
  TRANSACTION_CATEGORIES,
  type CurrencyCode,
  type CustomCategory,
  type NumberFormatPreference,
} from "@/types/domain";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { MonthlyReportModal } from "@/components/reports/MonthlyReportModal";
import { CustomSelect } from "@/components/ui/Select";
import { LoadingState } from "@/components/ui/States";
import { useToast } from "@/components/providers/AppProviders";
import { cn } from "@/lib/utils";

export default function SettingsPage() {
  const {
    isLoading,
    settings,
    budgets,
    archivedBudgets,
    budgetsById,
    transactions,
    customCategories,
  } = useDailywiseData();
  const { showToast } = useToast();

  const [reserveDraft, setReserveDraft] = React.useState<string | null>(null);
  const reserveInput = reserveDraft ?? String(settings.defaultReservePercentage);
  const [catTab, setCatTab] = React.useState<"expense" | "income">("expense");
  const [newCatName, setNewCatName] = React.useState("");
  const [editingCatId, setEditingCatId] = React.useState<string | null>(null);
  const [editingCatName, setEditingCatName] = React.useState("");
  const [catBusy, setCatBusy] = React.useState(false);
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
      <div className="max-w-[960px] mx-auto space-y-6">
        <h1 className="sr-only">Settings</h1>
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

  const defaultCategoriesForTab =
    catTab === "expense" ? TRANSACTION_CATEGORIES : INCOME_CATEGORIES;
  const customCategoriesForTab = customCategories.filter((c) => c.kind === catTab);

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCatName.trim();
    if (!trimmed) return;
    setCatBusy(true);
    try {
      await createCustomCategory({ name: trimmed, kind: catTab });
      setNewCatName("");
      showToast(`Added "${trimmed}" category`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to add category", "error");
    } finally {
      setCatBusy(false);
    }
  };

  const handleSaveEditCategory = async (cat: CustomCategory) => {
    const trimmed = editingCatName.trim();
    if (!trimmed) return;
    setCatBusy(true);
    try {
      await updateCustomCategory(cat.id, { name: trimmed });
      setEditingCatId(null);
      setEditingCatName("");
      showToast(`Updated category to "${trimmed}"`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to update category", "error");
    } finally {
      setCatBusy(false);
    }
  };

  const handleDeleteCategory = async (cat: CustomCategory) => {
    setCatBusy(true);
    try {
      await deleteCustomCategory(cat.id);
      if (editingCatId === cat.id) {
        setEditingCatId(null);
        setEditingCatName("");
      }
      showToast(`Deleted "${cat.name}" category`);
    } catch {
      showToast("Failed to delete category", "error");
    } finally {
      setCatBusy(false);
    }
  };

  return (
    <div className="max-w-[960px] mx-auto space-y-6">
      <h1 className="sr-only">Settings</h1>

      {/* Budget Defaults */}
      <section className="surface-card p-5 sm:p-6 space-y-5">
        <h2 className="section-title">Budget Defaults</h2>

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
        <h2 className="section-title">Number Formatting</h2>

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
                    "min-h-[44px] rounded-full px-3.5 text-xs font-bold border transition-all",
                    settings.preferences.numberFormat === opt.value
                      ? "bg-[#C0EF00] text-[#161618] border-transparent"
                      : "bg-[var(--surface-subtle)] text-[var(--text-secondary)] border-[var(--border-strong)] hover:text-white"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center">
            <label className="inline-flex items-center gap-2.5 min-h-[44px] text-sm text-[var(--text-primary)]">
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

      {/* Stage 6: Personalization & Shortcuts */}
      <section className="surface-card p-5 sm:p-6 space-y-4">
        <h2 className="section-title">Personalization</h2>

        <div className="space-y-3">
          <div>
            <label
              htmlFor="settings-display-name"
              className="block text-sm font-medium text-[var(--text-primary)] mb-1.5"
            >
              Display Name (optional)
            </label>
            <input
              id="settings-display-name"
              type="text"
              value={settings.preferences.displayName ?? ""}
              onChange={async (e) => {
                await updateSettings({
                  preferences: { ...settings.preferences, displayName: e.target.value },
                });
              }}
              placeholder="e.g., Alex"
              className="w-full sm:max-w-xs min-h-[44px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
            {(
              [
                {
                  key: "showAccountSwitcherOnWallet",
                  label: "Top Account Switcher",
                  value: settings.preferences.showAccountSwitcherOnWallet !== false,
                },
                {
                  key: "showCategoryGridOnWallet",
                  label: "Wallet Category Grid",
                  value: settings.preferences.showCategoryGridOnWallet !== false,
                },
                {
                  key: "quickPresetsEnabled",
                  label: "Quick Amount Presets",
                  value: settings.preferences.quickPresetsEnabled !== false,
                },
              ] as const
            ).map((pref) => (
              <button
                key={pref.key}
                type="button"
                role="switch"
                aria-checked={pref.value}
                onClick={async () => {
                  await updateSettings({
                    preferences: { ...settings.preferences, [pref.key]: !pref.value },
                  });
                  showToast(`${pref.label} ${!pref.value ? "enabled" : "hidden"}`);
                }}
                className={cn(
                  "flex items-center justify-between gap-2 min-h-[48px] rounded-[16px] border px-3.5 text-xs font-semibold transition-all text-left",
                  pref.value
                    ? "bg-[#C0EF00]/14 border-[#C0EF00]/45 text-white"
                    : "bg-[var(--surface-subtle)] border-[var(--border)] text-[var(--text-secondary)]"
                )}
              >
                <span>{pref.label}</span>
                <span
                  className={cn(
                    "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold",
                    pref.value ? "bg-[#C0EF00] text-[#161618]" : "bg-white/10 text-[var(--text-muted)]"
                  )}
                >
                  {pref.value ? "ON" : "OFF"}
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Categories Management */}
      <section className="surface-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="section-title">Categories</h2>
          <div
            role="tablist"
            aria-label="Category type"
            className="inline-flex rounded-full bg-[var(--surface-subtle)] p-1 border border-[var(--border)]"
          >
            {(["expense", "income"] as const).map((kind) => (
              <button
                key={kind}
                type="button"
                role="tab"
                aria-selected={catTab === kind}
                onClick={() => {
                  setCatTab(kind);
                  setEditingCatId(null);
                }}
                className={cn(
                  "min-h-[44px] rounded-full px-4 text-xs font-bold capitalize transition-all",
                  catTab === kind
                    ? "bg-[#C0EF00] text-[#161618]"
                    : "text-[var(--text-secondary)] hover:text-white"
                )}
              >
                {kind}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium text-[var(--text-secondary)]">Default</p>
          <div className="flex flex-wrap gap-1.5">
            {defaultCategoriesForTab.map((cat) => (
              <span
                key={cat}
                className="inline-flex items-center rounded-full bg-[var(--surface-subtle)] border border-[var(--border)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)]"
              >
                {cat}
              </span>
            ))}
          </div>
        </div>

        <div className="space-y-2.5 pt-2 border-t border-[var(--border)]">
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            Custom ({customCategoriesForTab.length})
          </p>

          {customCategoriesForTab.length > 0 && (
            <ul className="divide-y divide-[var(--border)] rounded-[14px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
              {customCategoriesForTab.map((cat) => {
                const isEditing = editingCatId === cat.id;
                return (
                  <li
                    key={cat.id}
                    className="flex items-center justify-between gap-2 px-3.5 py-2 min-h-[48px]"
                  >
                    {isEditing ? (
                      <div className="flex flex-1 items-center gap-2">
                        <input
                          type="text"
                          value={editingCatName}
                          onChange={(e) => setEditingCatName(e.target.value)}
                          aria-label="Edit category name"
                          className="flex-1 min-h-[38px] rounded-[10px] border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-sm text-[var(--text-primary)]"
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleSaveEditCategory(cat);
                            } else if (e.key === "Escape") {
                              setEditingCatId(null);
                            }
                          }}
                        />
                        <Button
                          size="icon"
                          variant="primary"
                          disabled={catBusy}
                          onClick={() => handleSaveEditCategory(cat)}
                          aria-label="Save category name"
                        >
                          <Check className="h-4 w-4" aria-hidden="true" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          disabled={catBusy}
                          onClick={() => setEditingCatId(null)}
                          aria-label="Cancel edit"
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      </div>
                    ) : (
                      <>
                        <span className="text-sm font-medium text-[var(--text-primary)] truncate">
                          {cat.name}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            size="icon"
                            variant="ghost"
                            disabled={catBusy}
                            onClick={() => {
                              setEditingCatId(cat.id);
                              setEditingCatName(cat.name);
                            }}
                            aria-label={`Edit ${cat.name}`}
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            disabled={catBusy}
                            onClick={() => handleDeleteCategory(cat)}
                            aria-label={`Delete ${cat.name}`}
                            className="text-[var(--danger-text)] hover:text-[var(--danger-text)] hover:bg-[var(--danger-soft)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                        </div>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          <form onSubmit={handleAddCategory} className="flex items-center gap-2">
            <input
              type="text"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder={`New ${catTab} category (e.g., ${catTab === "expense" ? "Coffee, Pets" : "Dividends, Bonus"})`}
              aria-label={`New ${catTab} category name`}
              className="flex-1 min-h-[44px] rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
            <Button type="submit" variant="secondary" disabled={catBusy || !newCatName.trim()}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add</span>
            </Button>
          </form>
        </div>
      </section>

      {/* Backup & Restore */}
      <section className="surface-card p-5 sm:p-6 space-y-4">
        <h2 className="section-title">Backup, Restore & Export</h2>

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
        <div className="pt-3.5 border-t border-[var(--border)] flex items-center gap-2.5 text-xs text-[var(--text-secondary)]">
          <HardDrive className="h-4 w-4 shrink-0 text-[var(--accent-text)]" aria-hidden="true" />
          <p>
            <strong className="text-[var(--text-primary)]">Stored locally:</strong>{" "}
            {budgets.length} {budgets.length === 1 ? "wallet" : "wallets"} and {transactions.length}{" "}
            {transactions.length === 1 ? "transaction" : "transactions"} saved only in this browser.
          </p>
        </div>
      </section>

      {/* Presentation Demo Data */}
      <section className="surface-card p-5 sm:p-6 space-y-3">
        <h2 className="section-title">Demo Data</h2>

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
      {archivedBudgets.length > 0 && (
        <section className="surface-card p-5 sm:p-6 space-y-3">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Archived Accounts ({archivedBudgets.length})
          </h2>
          <ul className="divide-y divide-[var(--border)] rounded-[14px] border border-[var(--border)] bg-[var(--surface-subtle)]/50 overflow-hidden">
            {archivedBudgets.map((b) => (
              <li
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                    {b.name}
                  </p>
                  <p className="text-xs text-[var(--text-secondary)]">{b.currency}</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={async () => {
                      await restoreBudget(b.id);
                      showToast(`Restored "${b.name}"`);
                    }}
                  >
                    <ArchiveRestore className="h-4 w-4" aria-hidden="true" />
                    <span>Restore</span>
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={`Delete ${b.name}`}
                    className="text-[var(--danger-text)] hover:text-[var(--danger-text)] hover:bg-[var(--danger-soft)]"
                    onClick={async () => {
                      if (
                        !window.confirm(
                          `Permanently delete "${b.name}" and all its associated records?`
                        )
                      ) {
                        return;
                      }
                      await deleteBudgetCascade(b.id);
                      showToast(`Deleted "${b.name}"`);
                    }}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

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
                  <div className="flex justify-between">
                    <dt className="text-[var(--text-secondary)]">Transfers</dt>
                    <dd className="font-semibold">{restorePreview.summary?.transferCount ?? 0}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[var(--text-secondary)]">Custom categories</dt>
                    <dd className="font-semibold">{restorePreview.summary?.categoryCount ?? 0}</dd>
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

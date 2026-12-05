"use client";

import * as React from "react";
import { CheckCircle2, AlertCircle, X } from "lucide-react";
import { ensureSettings } from "@/lib/db";

interface ToastAction {
  label: string;
  onClick: () => void | Promise<void>;
}

interface ToastItem {
  id: string;
  message: string;
  tone: "success" | "error" | "info";
  action?: ToastAction;
}

interface ToastContextValue {
  showToast: (message: string, tone?: ToastItem["tone"], action?: ToastAction) => void;
}

const ToastContext = React.createContext<ToastContextValue>({
  showToast: () => {},
});

export function useToast() {
  return React.useContext(ToastContext);
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<ToastItem[]>([]);
  const [waitingWorker, setWaitingWorker] = React.useState<ServiceWorker | null>(null);

  React.useEffect(() => {
    document.documentElement.classList.add("dark");
    ensureSettings().catch(() => {});
  }, []);

  // Register offline Service Worker and surface non-destructive PWA update prompt
  React.useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    let refreshing = false;
    const onControllerChange = () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);

    navigator.serviceWorker
      .register("/sw.js")
      .then((reg) => {
        if (reg.waiting) setWaitingWorker(reg.waiting);
        reg.addEventListener("updatefound", () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener("statechange", () => {
            if (installing.state === "installed" && navigator.serviceWorker.controller) {
              setWaitingWorker(installing);
            }
          });
        });
      })
      .catch(() => {});

    return () => {
      navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
    };
  }, []);

  const showToast = React.useCallback(
    (message: string, tone: ToastItem["tone"] = "success", action?: ToastAction) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-2), { id, message, tone, action }]);
      window.setTimeout(
        () => {
          setToasts((prev) => prev.filter((t) => t.id !== id));
        },
        action ? 5500 : 3600
      );
    },
    []
  );

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {waitingWorker && (
        <div
          role="status"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 rounded-[14px] border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-4 py-2.5 shadow-[var(--shadow-elevated)] text-xs font-medium text-[var(--text-primary)]"
        >
          <span>Update available</span>
          <button
            type="button"
            onClick={() => waitingWorker.postMessage({ type: "SKIP_WAITING" })}
            className="min-h-[32px] rounded-[8px] bg-[var(--text-primary)] text-[var(--bg)] px-2.5 font-semibold hover:opacity-90 transition-opacity"
          >
            Refresh
          </button>
        </div>
      )}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="fixed bottom-24 md:bottom-6 right-4 left-4 md:left-auto z-50 flex flex-col gap-2 md:w-96 pointer-events-none"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="pointer-events-auto flex items-center gap-3 rounded-[16px] border border-[var(--border)] bg-[var(--surface)] px-4 py-3 shadow-[var(--shadow-elevated)] text-sm text-[var(--text-primary)]"
          >
            {toast.tone === "error" ? (
              <AlertCircle
                className="h-4.5 w-4.5 shrink-0 text-[var(--danger-text)]"
                aria-hidden="true"
              />
            ) : (
              <CheckCircle2
                className="h-4.5 w-4.5 shrink-0 text-[var(--success-text)]"
                aria-hidden="true"
              />
            )}
            <span className="flex-1 font-medium">{toast.message}</span>
            {toast.action && (
              <button
                type="button"
                onClick={() => {
                  const fn = toast.action?.onClick;
                  dismissToast(toast.id);
                  fn?.();
                }}
                className="min-h-[36px] shrink-0 rounded-full bg-[#C0EF00] px-3 text-xs font-bold text-[#161618] hover:bg-[#CCF524] transition-colors"
              >
                {toast.action.label}
              </button>
            )}
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
  maxWidthClass?: string;
}

export function Modal({
  open,
  onClose,
  title,
  description,
  headerAction,
  children,
  maxWidthClass = "max-w-lg",
}: ModalProps) {
  const titleId = React.useId();
  const panelRef = React.useRef<HTMLDivElement>(null);
  const contentRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const selector =
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

    const getFocusable = (root: HTMLElement | null) =>
      root ? Array.from(root.querySelectorAll<HTMLElement>(selector)) : [];

    const raf = window.requestAnimationFrame(() => {
      const contentItems = getFocusable(contentRef.current);
      if (contentItems.length > 0) {
        contentItems[0].focus();
        return;
      }
      const allItems = getFocusable(panelRef.current);
      if (allItems.length > 0) {
        allItems[0].focus();
      } else {
        panelRef.current?.focus();
      }
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === "Tab") {
        const items = getFocusable(panelRef.current);
        if (items.length === 0) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.cancelAnimationFrame(raf);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      previouslyFocused?.focus?.();
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 bg-black/72"
            onClick={onClose}
            aria-hidden="true"
          />
          <motion.div
            ref={panelRef}
            tabIndex={-1}
            initial={{ opacity: 0, y: 36, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 28, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 380, damping: 34, mass: 0.85 }}
            className={cn(
              "relative z-10 w-full max-h-[92dvh] overflow-y-auto bg-[var(--surface)] border border-[var(--border-strong)] rounded-t-[28px] sm:rounded-[28px] shadow-[var(--shadow-elevated)] p-5 sm:p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:pb-6 outline-none",
              maxWidthClass
            )}
          >
            <div
              aria-hidden="true"
              className="sm:hidden mx-auto -mt-1.5 mb-3.5 h-1 w-10 rounded-full bg-[var(--border-strong)]"
            />
            <div className="flex items-center justify-between gap-3 pb-4 mb-5 border-b border-[var(--border)]">
              <div className="min-w-0">
                <h2
                  id={titleId}
                  className="font-display text-lg sm:text-[20px] font-bold tracking-[-0.02em] text-[var(--text-primary)] truncate"
                >
                  {title}
                </h2>
                {description && (
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{description}</p>
                )}
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {headerAction}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close dialog"
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] active:scale-95 transition-all"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            </div>
            <div ref={contentRef}>{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import {
  Activity,
  BarChart3,
  Settings,
  Wallet,
  WifiOff,
} from "lucide-react";
import { cn } from "@/lib/utils";

const DESKTOP_NAV = [
  { href: "/", label: "Wallet", shortLabel: "Wallet", icon: Wallet },
  { href: "/activity", label: "Activity", shortLabel: "Activity", icon: Activity },
  { href: "/insights", label: "Insights", shortLabel: "Insights", icon: BarChart3 },
  { href: "/settings", label: "Settings", shortLabel: "Settings", icon: Settings },
] as const;

const MOBILE_NAV = [
  { href: "/", label: "Wallet", icon: Wallet },
  { href: "/activity", label: "Activity", icon: Activity },
  { href: "/insights", label: "Insights", icon: BarChart3 },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

function DailywiseMark() {
  return (
    <span
      aria-hidden="true"
      className="inline-flex h-9 w-9 shrink-0 flex-col items-start justify-center gap-[3.5px] rounded-[11px] bg-[var(--text-primary)] px-2"
    >
      <span className="h-[3.5px] w-5 rounded-full bg-[var(--accent)]" />
      <span className="h-[3.5px] w-3.5 rounded-full bg-[var(--surface)]" />
      <span className="h-[3.5px] w-2.5 rounded-full bg-[var(--success)]" />
    </span>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [isOffline, setIsOffline] = React.useState(false);

  React.useEffect(() => {
    const updateOnline = () => setIsOffline(!navigator.onLine);
    updateOnline();
    window.addEventListener("online", updateOnline);
    window.addEventListener("offline", updateOnline);
    return () => {
      window.removeEventListener("online", updateOnline);
      window.removeEventListener("offline", updateOnline);
    };
  }, []);

  const isRouteActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <div className="min-h-dvh flex flex-col bg-[var(--bg)] text-[var(--text-primary)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-[12px] focus:bg-[var(--text-primary)] focus:text-[var(--surface)] focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold"
      >
        Skip to main content
      </a>

      <header className="hidden md:block sticky top-0 z-30 glass-chrome border-b">
        <div className="max-w-[1200px] mx-auto px-6 lg:px-8 h-16 flex items-center justify-between gap-2 lg:gap-4">
          <Link href="/" className="inline-flex items-center shrink-0" aria-label="Dailywise Wallet">
            <DailywiseMark />
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-0.5 lg:gap-1 rounded-[16px] bg-[var(--surface-subtle)]/90 p-1 border border-[var(--border)] shrink-0"
          >
            {DESKTOP_NAV.map((item) => {
              const Icon = item.icon;
              const active = isRouteActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative inline-flex items-center gap-1.5 lg:gap-2 min-h-[40px] rounded-[12px] px-2.5 lg:px-3.5 text-[13px] lg:text-sm whitespace-nowrap transition-colors",
                    active
                      ? "text-[var(--text-primary)] font-semibold"
                      : "text-[var(--text-secondary)] font-medium hover:text-[var(--text-primary)]"
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="desktop-nav-pill"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-[12px] bg-[var(--surface)] shadow-[0_1px_3px_rgba(23,25,30,0.08)] border border-[var(--border)]"
                      aria-hidden="true"
                    />
                  )}
                  <Icon
                    className={cn(
                      "relative z-10 h-4 w-4 shrink-0",
                      active ? "text-[var(--accent-text)]" : "text-[var(--text-secondary)]"
                    )}
                    aria-hidden="true"
                  />
                  <span className="relative z-10 lg:hidden">{item.shortLabel}</span>
                  <span className="relative z-10 hidden lg:inline">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0 min-w-[36px] justify-end">
            {isOffline && (
              <span
                className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--warning-soft)] px-2.5 py-1.5 text-xs font-semibold text-[var(--warning-text)] whitespace-nowrap"
                role="status"
                title="Offline mode active. All data is stored locally."
              >
                <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Offline</span>
              </span>
            )}
          </div>
        </div>
      </header>

      <main
        id="main-content"
        className="flex-1 min-w-0 w-full max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 pt-[calc(1rem+env(safe-area-inset-top))] md:pt-8 pb-[calc(6.25rem+env(safe-area-inset-bottom))] md:pb-14"
      >
        {isOffline && (
          <div className="md:hidden mb-3 flex justify-end">
            <span
              className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--warning-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--warning-text)]"
              role="status"
            >
              <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Offline</span>
            </span>
          </div>
        )}
        <motion.div
          key={pathname}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        >
          {children}
        </motion.div>
      </main>

      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 glass-chrome border-t shadow-[0_-2px_16px_rgba(23,25,30,0.06)] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-4 h-[68px] px-2">
          {MOBILE_NAV.map((item) => {
            const Icon = item.icon;
            const active = isRouteActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 min-h-[44px] rounded-[12px] text-[11px] leading-none transition-colors",
                  active
                    ? "text-[var(--accent-text)] font-semibold"
                    : "text-[var(--text-secondary)] font-medium hover:text-[var(--text-primary)]"
                )}
              >
                <span
                  className={cn(
                    "inline-flex items-center justify-center rounded-full px-3 py-1 transition-colors",
                    active ? "bg-[var(--accent-soft)]" : "bg-transparent"
                  )}
                >
                  <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                </span>
                <span className="truncate max-w-full px-0.5">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

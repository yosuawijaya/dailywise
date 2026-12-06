"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  BarChart3,
  CalendarRange,
  Plus,
  Settings,
  ShieldCheck,
  Wallet,
  WifiOff,
} from "lucide-react";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "Wallet", icon: Wallet },
  { href: "/insights", label: "Insights", icon: BarChart3 },
  { href: "/planning", label: "Planning", icon: CalendarRange },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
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

  const handleQuickAdd = () => {
    if (pathname === "/") {
      window.dispatchEvent(new CustomEvent("dailywise:quick-add", { detail: { type: "expense" } }));
    } else {
      router.push("/?add=expense");
    }
  };

  return (
    <div className="min-h-dvh flex bg-[var(--bg)] text-[var(--text-primary)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-[12px] focus:bg-[var(--lime)] focus:text-[#0B0C10] focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold"
      >
        Skip to main content
      </a>

      {/* iPad & Desktop Left Navigation Rail (92px labeled rail on iPad Portrait & Landscape, 232px full sidebar on 1280px+) */}
      <aside
        aria-label="Primary navigation"
        className="hidden md:flex fixed inset-y-0 left-0 z-30 md:w-[92px] xl:w-[232px] flex-col justify-between border-r border-[var(--border)] bg-[#1A1A1E] px-2.5 xl:px-4 pt-[calc(1.25rem+env(safe-area-inset-top))] pb-[calc(1.25rem+env(safe-area-inset-bottom))] pl-[max(0.625rem,env(safe-area-inset-left))]"
      >
        <div className="space-y-6">
          {/* Dailywise Brand Logo */}
          <Link
            href="/"
            aria-label="Dailywise home"
            className="flex items-center justify-center xl:justify-start gap-2.5 px-1 xl:px-2 min-h-[44px] rounded-[14px] hover:bg-white/[0.04] transition-colors"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icons/icon-192.png?v=2"
              alt=""
              aria-hidden="true"
              width={36}
              height={36}
              className="h-9 w-9 shrink-0 rounded-[11px] border border-white/10 shadow-[0_6px_16px_-4px_rgba(147,95,240,0.45)] object-cover"
            />
            <span className="hidden xl:inline font-display text-[16px] font-bold tracking-tight text-white">
              Dailywise
            </span>
          </Link>

          {/* Primary Nav Links */}
          <nav className="space-y-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isRouteActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  title={item.label}
                  className={cn(
                    "relative flex flex-col xl:flex-row items-center justify-center xl:justify-start gap-1 xl:gap-3 min-h-[52px] xl:min-h-[46px] rounded-[14px] px-2 xl:px-3.5 py-1.5 xl:py-0 text-[11px] xl:text-sm transition-colors",
                    active
                      ? "text-[var(--text-primary)] font-semibold"
                      : "text-[var(--text-secondary)] font-medium hover:text-[var(--text-primary)] hover:bg-white/[0.04]"
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="desktop-rail-active"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-[14px] bg-[var(--accent-soft)] border border-[var(--accent)]/35"
                      aria-hidden="true"
                    />
                  )}
                  <Icon
                    className={cn(
                      "relative z-10 h-[20px] w-[20px] shrink-0",
                      active ? "text-[var(--accent-text)]" : "text-[var(--text-secondary)]"
                    )}
                    aria-hidden="true"
                  />
                  <span className="relative z-10 truncate">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Vibrant Lime Quick Add CTA */}
          <div className="pt-1">
            <button
              type="button"
              onClick={handleQuickAdd}
              aria-label="Add expense"
              className="w-full min-h-[46px] rounded-full bg-[#C0EF00] text-[#161618] hover:bg-[#CCF524] active:scale-[0.98] font-bold text-sm flex items-center justify-center gap-2 px-3 shadow-[0_10px_24px_-8px_rgba(192,239,0,0.45)] transition-all"
            >
              <Plus className="h-4.5 w-4.5 stroke-[2.5] shrink-0" aria-hidden="true" />
              <span className="hidden xl:inline">Quick Add</span>
            </button>
          </div>
        </div>

        {/* Footer Status */}
        <div className="space-y-2">
          {isOffline ? (
            <div
              role="status"
              title="Offline mode active. All data is stored locally."
              className="flex items-center justify-center lg:justify-start gap-2 rounded-[12px] bg-[var(--warning-soft)] px-2.5 py-2 text-xs font-semibold text-[var(--warning-text)]"
            >
              <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden lg:inline">Offline mode</span>
            </div>
          ) : (
            <div className="hidden xl:flex items-center gap-2 rounded-[12px] bg-white/[0.03] border border-[var(--border)] px-3 py-2 text-[11px] text-[var(--text-muted)]">
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--success-text)] shrink-0" aria-hidden="true" />
              <span>Local-first & private</span>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Canvas */}
      <main
        id="main-content"
        className="flex-1 min-w-0 w-full md:pl-[92px] xl:pl-[232px]"
      >
        <div className="w-full max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-8 pt-[calc(1rem+env(safe-area-inset-top))] md:pt-7 pb-[calc(7rem+env(safe-area-inset-bottom))] md:pb-[calc(3rem+env(safe-area-inset-bottom))] pr-[max(1rem,env(safe-area-inset-right))]">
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
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
          >
            {children}
          </motion.div>
        </div>
      </main>

      {/* Mobile Consumer-App Bottom Dock with Centered Electric Lime FAB */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#1A1A1E]/95 backdrop-blur-xl border-t border-white/10 pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 items-center h-[70px] px-2">
          {NAV_ITEMS.slice(0, 2).map((item) => {
            const Icon = item.icon;
            const active = isRouteActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 min-h-[44px] rounded-[12px] text-[11px] leading-none transition-colors",
                  active ? "text-white font-semibold" : "text-[var(--text-muted)] font-medium"
                )}
              >
                <Icon
                  className={cn("h-[20px] w-[20px]", active ? "text-[#C0EF00]" : "text-[var(--text-muted)]")}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
                {active && (
                  <span className="h-1 w-4 rounded-full bg-[#C0EF00]" aria-hidden="true" />
                )}
              </Link>
            );
          })}

          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={handleQuickAdd}
              aria-label="Quick add transaction"
              className="flex h-12 w-12 items-center justify-center rounded-full bg-[#C0EF00] text-[#161618] shadow-[0_8px_22px_-4px_rgba(192,239,0,0.5)] active:scale-95 transition-transform"
            >
              <Plus className="h-6 w-6 stroke-[2.5]" aria-hidden="true" />
            </button>
          </div>

          {NAV_ITEMS.slice(2).map((item) => {
            const Icon = item.icon;
            const active = isRouteActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 min-h-[44px] rounded-[12px] text-[11px] leading-none transition-colors",
                  active ? "text-white font-semibold" : "text-[var(--text-muted)] font-medium"
                )}
              >
                <Icon
                  className={cn("h-[20px] w-[20px]", active ? "text-[#C0EF00]" : "text-[var(--text-muted)]")}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
                {active && (
                  <span className="h-1 w-4 rounded-full bg-[#C0EF00]" aria-hidden="true" />
                )}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

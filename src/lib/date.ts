import type { Weekday } from "@/types/domain";

export const WEEKDAY_LABELS: Record<Weekday, { short: string; letter: string; full: string }> = {
  0: { short: "Sun", letter: "S", full: "Sunday" },
  1: { short: "Mon", letter: "M", full: "Monday" },
  2: { short: "Tue", letter: "T", full: "Tuesday" },
  3: { short: "Wed", letter: "W", full: "Wednesday" },
  4: { short: "Thu", letter: "T", full: "Thursday" },
  5: { short: "Fri", letter: "F", full: "Friday" },
  6: { short: "Sat", letter: "S", full: "Saturday" },
};

export const ALL_WEEKDAYS: Weekday[] = [1, 2, 3, 4, 5, 6, 0];

/**
 * Returns today's local calendar date as YYYY-MM-DD (timezone-safe).
 */
export function getTodayISO(referenceDate: Date = new Date()): string {
  const year = referenceDate.getFullYear();
  const month = String(referenceDate.getMonth() + 1).padStart(2, "0");
  const day = String(referenceDate.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Parse a YYYY-MM-DD string into a UTC midnight Date object for deterministic calendar arithmetic.
 */
export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
}

/**
 * Add days to a YYYY-MM-DD string and return a new YYYY-MM-DD string.
 */
export function addDaysISO(iso: string, days: number): string {
  const dt = parseISODate(iso);
  dt.setUTCDate(dt.getUTCDate() + days);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Count how many dates in [startISO, endISO] (inclusive) fall on one of `activeDays`.
 */
export function countActiveDaysInRange(
  startISO: string,
  endISO: string,
  activeDays: Weekday[]
): number {
  if (!startISO || !endISO || activeDays.length === 0) return 0;
  if (startISO > endISO) return 0;

  const activeSet = new Set<number>(activeDays);
  const start = parseISODate(startISO);
  const end = parseISODate(endISO);

  let count = 0;
  const cursor = new Date(start.getTime());
  // Safety cap at 3660 days (10 years) to guard against malformed ranges
  let iterations = 0;
  while (cursor.getTime() <= end.getTime() && iterations < 3660) {
    if (activeSet.has(cursor.getUTCDay())) {
      count += 1;
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    iterations += 1;
  }
  return count;
}

/**
 * Count remaining active spending days from `asOfISO` (inclusive) through `endDate` (inclusive),
 * bounded below by `startDate`. If `asOfISO > endDate`, returns 0.
 */
export function countRemainingSpendingDays(
  startDate: string,
  endDate: string,
  activeDays: Weekday[],
  asOfISO: string = getTodayISO()
): number {
  if (!startDate || !endDate || activeDays.length === 0) return 0;
  if (asOfISO > endDate) return 0;
  const effectiveStart = asOfISO > startDate ? asOfISO : startDate;
  return countActiveDaysInRange(effectiveStart, endDate, activeDays);
}

/**
 * Format YYYY-MM-DD into a human-readable short date like "Dec 2, 2026".
 */
export function formatDisplayDate(iso: string): string {
  if (!iso) return "";
  const dt = parseISODate(iso);
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(dt);
}

/**
 * Format YYYY-MM-DD into a compact month+day like "Dec 2".
 */
export function formatShortDate(iso: string): string {
  if (!iso) return "";
  const dt = parseISODate(iso);
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(dt);
}

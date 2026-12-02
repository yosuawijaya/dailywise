import type { CurrencyCode, NumberFormatPreference } from "@/types/domain";

export interface CurrencyMeta {
  code: CurrencyCode;
  name: string;
  symbol: string;
  decimals: number;
}

export const CURRENCIES: Record<CurrencyCode, CurrencyMeta> = {
  HKD: { code: "HKD", name: "Hong Kong Dollar", symbol: "HK$", decimals: 2 },
  USD: { code: "USD", name: "US Dollar", symbol: "$", decimals: 2 },
  EUR: { code: "EUR", name: "Euro", symbol: "€", decimals: 2 },
  GBP: { code: "GBP", name: "British Pound", symbol: "£", decimals: 2 },
  SGD: { code: "SGD", name: "Singapore Dollar", symbol: "S$", decimals: 2 },
  IDR: { code: "IDR", name: "Indonesian Rupiah", symbol: "Rp", decimals: 0 },
  JPY: { code: "JPY", name: "Japanese Yen", symbol: "¥", decimals: 0 },
  AUD: { code: "AUD", name: "Australian Dollar", symbol: "A$", decimals: 2 },
  CAD: { code: "CAD", name: "Canadian Dollar", symbol: "C$", decimals: 2 },
  MYR: { code: "MYR", name: "Malaysian Ringgit", symbol: "RM", decimals: 2 },
  TWD: { code: "TWD", name: "New Taiwan Dollar", symbol: "NT$", decimals: 0 },
  KRW: { code: "KRW", name: "South Korean Won", symbol: "₩", decimals: 0 },
};

export const CURRENCY_LIST: CurrencyMeta[] = Object.values(CURRENCIES);

export function getCurrencyMeta(code: CurrencyCode): CurrencyMeta {
  return CURRENCIES[code] ?? { code, name: code, symbol: `${code} `, decimals: 2 };
}

export function getMinorUnitFactor(code: CurrencyCode): number {
  const decimals = getCurrencyMeta(code).decimals;
  return Math.pow(10, decimals);
}

/**
 * Convert a user-entered major unit number (e.g. 225.50) into integer minor units (e.g. 22550).
 */
export function toMinorUnits(majorAmount: number, currency: CurrencyCode): number {
  if (!Number.isFinite(majorAmount)) return 0;
  const factor = getMinorUnitFactor(currency);
  return Math.round(majorAmount * factor);
}

/**
 * Convert integer minor units (e.g. 22550) into major units (e.g. 225.5).
 */
export function fromMinorUnits(minorAmount: number, currency: CurrencyCode): number {
  const factor = getMinorUnitFactor(currency);
  return minorAmount / factor;
}

export interface FormatMoneyOptions {
  showDecimals?: boolean;
  numberFormat?: NumberFormatPreference;
  showSign?: boolean;
}

/**
 * Format integer minor units into a readable currency string (e.g. "HKD 225" or "HKD 94.50").
 */
export function formatMoney(
  minorAmount: number,
  currency: CurrencyCode,
  options: FormatMoneyOptions = {}
): string {
  const meta = getCurrencyMeta(currency);
  const major = fromMinorUnits(minorAmount, currency);
  const isNegative = minorAmount < 0;
  const absMajor = Math.abs(major);

  const hasFraction = meta.decimals > 0 && Math.abs(minorAmount % getMinorUnitFactor(currency)) > 0;
  const showDecimals = options.showDecimals ?? hasFraction;
  const fractionDigits = meta.decimals === 0 ? 0 : showDecimals ? meta.decimals : 0;

  let formattedNumber: string;
  if (options.numberFormat === "compact" && absMajor >= 10000) {
    formattedNumber = new Intl.NumberFormat("en-US", {
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(absMajor);
  } else {
    formattedNumber = new Intl.NumberFormat("en-US", {
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: meta.decimals,
    }).format(absMajor);
  }

  const sign = isNegative ? "-" : options.showSign && minorAmount > 0 ? "+" : "";
  return `${sign}${meta.code} ${formattedNumber}`;
}

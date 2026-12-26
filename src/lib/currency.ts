import type { CurrencyCode } from "@/types/invoice";

export interface CurrencyMeta {
  code: CurrencyCode;
  label: string;
  symbol: string;
  pdfSymbol: string;
  decimals: number;
}

export const SUPPORTED_CURRENCIES: CurrencyMeta[] = [
  { code: "USD", label: "US Dollar ($)", symbol: "$", pdfSymbol: "$", decimals: 2 },
  { code: "EUR", label: "Euro (€)", symbol: "€", pdfSymbol: "EUR ", decimals: 2 },
  { code: "GBP", label: "British Pound (£)", symbol: "£", pdfSymbol: "GBP ", decimals: 2 },
  { code: "INR", label: "Indian Rupee (₹)", symbol: "₹", pdfSymbol: "Rs. ", decimals: 2 },
  { code: "CAD", label: "Canadian Dollar (CA$)", symbol: "CA$", pdfSymbol: "CA$", decimals: 2 },
  { code: "AUD", label: "Australian Dollar (A$)", symbol: "A$", pdfSymbol: "A$", decimals: 2 },
  { code: "JPY", label: "Japanese Yen (¥)", symbol: "¥", pdfSymbol: "JPY ", decimals: 0 },
  { code: "SGD", label: "Singapore Dollar (S$)", symbol: "S$", pdfSymbol: "S$", decimals: 2 },
  { code: "AED", label: "UAE Dirham (AED)", symbol: "AED ", pdfSymbol: "AED ", decimals: 2 },
];

export function getCurrencyMeta(code: string): CurrencyMeta {
  return (
    SUPPORTED_CURRENCIES.find((c) => c.code === code) ?? SUPPORTED_CURRENCIES[0]
  );
}

export function formatCurrency(amount: number, currency: string = "USD"): string {
  const meta = getCurrencyMeta(currency);
  const safe = Number.isFinite(amount) ? amount : 0;
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: meta.code,
      minimumFractionDigits: meta.decimals,
      maximumFractionDigits: meta.decimals,
    }).format(safe);
  } catch {
    return `${meta.symbol}${safe.toFixed(meta.decimals)}`;
  }
}

/**
 * Formats currency using ASCII-safe symbols for WinAnsi standard PDF fonts.
 */
export function formatCurrencyForPdf(amount: number, currency: string = "USD"): string {
  const meta = getCurrencyMeta(currency);
  const safe = Number.isFinite(amount) ? amount : 0;
  const formattedNumber = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: meta.decimals,
    maximumFractionDigits: meta.decimals,
  }).format(Math.abs(safe));
  const prefix = safe < 0 ? "-" : "";
  return `${prefix}${meta.pdfSymbol}${formattedNumber}`;
}

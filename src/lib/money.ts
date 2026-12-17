import type { CurrencyCode, Settings } from '../types';

/** Rough starting rates (units per US dollar). People can change the rate in Settings. */
export const DEFAULT_RATES: Record<CurrencyCode, number> = {
  USD: 1,
  EUR: 0.92,
  GBP: 0.79,
  INR: 85,
};

export const CURRENCY_NAMES: Record<CurrencyCode, string> = {
  USD: 'US dollar',
  EUR: 'Euro',
  GBP: 'British pound',
  INR: 'Indian rupee',
};

export function convert(usd: number, settings: Settings): number {
  return usd * settings.rate;
}

export function toUsd(local: number, settings: Settings): number {
  return settings.rate > 0 ? local / settings.rate : local;
}

/** Round prices to a tidy figure so estimates do not look falsely precise. */
function tidy(value: number): number {
  if (value < 20) return Math.round(value);
  if (value < 200) return Math.round(value / 5) * 5;
  if (value < 2000) return Math.round(value / 10) * 10;
  return Math.round(value / 50) * 50;
}

export function formatMoney(usd: number, settings: Settings, exact = false): string {
  const local = convert(usd, settings);
  const value = exact ? Math.round(local) : tidy(local);
  const locale = settings.currency === 'INR' ? 'en-IN' : undefined;
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: settings.currency,
    maximumFractionDigits: 0,
  }).format(value);
}

/** Format an amount that is already in the chosen currency. */
export function formatLocal(value: number, settings: Settings): string {
  const locale = settings.currency === 'INR' ? 'en-IN' : undefined;
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: settings.currency,
    maximumFractionDigits: 0,
  }).format(Math.round(value));
}

export function currencySymbol(settings: Settings): string {
  const parts = new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: settings.currency,
    maximumFractionDigits: 0,
  }).formatToParts(0);
  return parts.find((p) => p.type === 'currency')?.value ?? settings.currency;
}

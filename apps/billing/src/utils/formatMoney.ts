import type { CSSProperties } from 'react';
import { currentLocale } from '../flutics-ui';

/** ISO 4217 minor-unit exponent (matches SQL fx_exponent). */
export function fxExponent(currency: string): number {
  const cur = currency.toUpperCase();
  if (cur === 'JPY' || cur === 'CLP') return 0;
  return 2;
}

export function formatMinor(
  minor: number | bigint | null | undefined,
  currency = 'BRL',
  locale = currentLocale(),
): string {
  if (minor == null) return '—';
  const exp = fxExponent(currency);
  const major = Number(minor) / 10 ** exp;
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(major);
}

export const tabularNums: CSSProperties = { fontVariantNumeric: 'tabular-nums' };
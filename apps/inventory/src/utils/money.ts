import type { CSSProperties } from 'react';
import { currentLocale } from '../flutics-ui';

/** ISO 4217 minor-unit exponent (matches SQL fx_exponent). */
export function fxExponent(currency: string): number {
  const cur = currency.toUpperCase();
  if (cur === 'JPY' || cur === 'CLP') return 0;
  return 2;
}

/** Banker's rounding — mirrors Postgres round_half_even. */
export function roundHalfEven(val: number, places: number): number {
  if (!Number.isFinite(val)) return val;
  const p = Math.max(0, places);
  const factor = 10 ** p;
  const scaled = val * factor;
  const whole = scaled < 0 ? Math.ceil(scaled) : Math.floor(scaled);
  const rem = scaled - whole;
  if (Math.abs(rem) > 0.5) {
    return (Math.sign(val) * (Math.abs(whole) + 1)) / factor;
  }
  if (Math.abs(rem) < 0.5) {
    return whole / factor;
  }
  if (Math.abs(whole) % 2 === 0) {
    return whole / factor;
  }
  return (Math.sign(val) * (Math.abs(whole) + 1)) / factor;
}

export function formatMinor(minor: number | bigint | null | undefined, currency = 'BRL', locale = currentLocale()): string {
  if (minor == null) return '—';
  const exp = fxExponent(currency);
  const major = Number(minor) / 10 ** exp;
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(major);
}

export const tabularNums: CSSProperties = { fontVariantNumeric: 'tabular-nums' };
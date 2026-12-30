import { currentLocale } from './flutics-ui';

export const brl = (minor: number, compact = false) =>
  new Intl.NumberFormat(currentLocale(), { style: 'currency', currency: 'BRL', maximumFractionDigits: 0, notation: compact ? 'compact' : 'standard' }).format(minor / 100);

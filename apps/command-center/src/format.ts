export const brl = (minor: number, compact = false) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0, notation: compact ? 'compact' : 'standard' }).format(minor / 100);

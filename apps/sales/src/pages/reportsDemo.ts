// Demo numbers for the Relatórios screen. Not read from the backend yet. Values are in centavos.
export const MONTHS = ['jul', 'ago', 'set', 'out', 'nov', 'dez'];

export const REVENUE_BY_MONTH = [4120000, 4875000, 4390000, 5640000, 6215000, 3980000];
export const FORECAST_BY_MONTH = [
  { month: 'dez', weighted: 2310000, open: 5200000 },
  { month: 'jan', weighted: 3470000, open: 8100000 },
  { month: 'fev', weighted: 2150000, open: 6400000 },
  { month: 'mar', weighted: 1280000, open: 4600000 },
];

export const BY_TEAM = [
  { team: 'Equipe Sudeste', won: 14, lost: 6, value: 9240000, cycle_days: 31 },
  { team: 'Equipe Sul', won: 9, lost: 5, value: 5870000, cycle_days: 27 },
  { team: 'Contas-chave', won: 4, lost: 1, value: 7410000, cycle_days: 58 },
  { team: 'Equipe Norte', won: 5, lost: 8, value: 2130000, cycle_days: 36 },
];

export const BY_SOURCE = [
  { source: 'Indicação', won: 11, lost: 3 },
  { source: 'Inbox', won: 9, lost: 7 },
  { source: 'Visita', won: 7, lost: 5 },
  { source: 'Site', won: 3, lost: 4 },
  { source: 'Feira', won: 2, lost: 1 },
];

export const QUOTE_FUNNEL = [
  { label: 'Criados', count: 126 },
  { label: 'Enviados', count: 103 },
  { label: 'Aceitos', count: 41 },
  { label: 'Viraram pedido', count: 38 },
];

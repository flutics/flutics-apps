import type { StationRow } from './station-data';
import './i18n';
import { localizedList } from './flutics-ui';

export type Step = {
  key: string;
  title: string;
  hint: string;
  links: { label: string; app: string; path?: string }[];
};

export const STEPS: Step[] = localizedList([
  {
    key: 'base',
    title: 'Set up the master data',
    hint: 'Bring customers, products, and suppliers from Dolibarr or enter them by hand.',
    links: [{ label: 'Import from Dolibarr', app: 'import' }],
  },
  {
    key: 'pedido',
    title: 'Issue an order or quote',
    hint: 'Create the first order to start the flow.',
    links: [{ label: 'Open Sales', app: 'sales' }],
  },
  {
    key: 'estoque',
    title: 'Receive stock',
    hint: 'Receive purchases and check the receipt.',
    links: [{ label: 'Receiving', app: 'inventory', path: '/recebimento' }],
  },
  {
    key: 'faturar',
    title: 'Invoice and reconcile',
    hint: 'Invoice orders, check payables, and reconcile the bank statement.',
    links: [
      { label: 'Payables', app: 'billing', path: '/pagar' },
      { label: 'Bank reconciliation', app: 'billing', path: '/conciliacao' },
    ],
  },
]);

function visibleCount(rows: StationRow[], station: StationRow['station']): number | null {
  const r = rows.find((x) => x.station === station);
  if (!r?.visible || r.count == null) return null;
  return Number(r.count);
}

export function doneKeys(rows: StationRow[]): Set<string> {
  const done = new Set<string>();
  const sold = visibleCount(rows, 'sold');
  const delivered = visibleCount(rows, 'delivered');
  const pedidoDone = (sold != null && sold > 0) || (delivered != null && delivered > 0);
  if (pedidoDone) done.add('pedido');

  const billing = visibleCount(rows, 'billing');
  if (pedidoDone && billing === 0) done.add('faturar');
  return done;
}

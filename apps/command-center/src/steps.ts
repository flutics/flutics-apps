import type { StationRow } from './station-data';

export type Step = {
  key: string;
  title: string;
  hint: string;
  links: { label: string; app: string; path?: string }[];
};

export const STEPS: Step[] = [
  {
    key: 'base',
    title: 'Cadastrar a base',
    hint: 'Traga clientes, produtos e fornecedores do Dolibarr ou cadastre à mão.',
    links: [{ label: 'Importar do Dolibarr', app: 'import' }],
  },
  {
    key: 'pedido',
    title: 'Emitir pedido ou proposta',
    hint: 'Crie o primeiro pedido para o fluxo começar.',
    links: [{ label: 'Abrir Vendas', app: 'sales' }],
  },
  {
    key: 'estoque',
    title: 'Receber estoque',
    hint: 'Dê entrada nas compras e confira o recebimento.',
    links: [{ label: 'Recebimento', app: 'inventory', path: '/recebimento' }],
  },
  {
    key: 'faturar',
    title: 'Faturar e conciliar',
    hint: 'Fature os pedidos, confira contas a pagar e concilie o extrato.',
    links: [
      { label: 'Contas a pagar', app: 'billing', path: '/pagar' },
      { label: 'Conciliação bancária', app: 'billing', path: '/conciliacao' },
    ],
  },
];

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
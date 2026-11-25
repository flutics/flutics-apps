export const ITEM_KIND: Record<string, string> = {
  raw_material: 'Matéria-prima',
  component: 'Componente',
  semi_finished: 'Semiacabado',
  finished_good: 'Acabado',
  packaging: 'Embalagem',
  consumable: 'Consumível',
};

export const SITUATION: Record<string, { label: string; color: string }> = {
  shortage: { label: 'Falta p/ pedidos', color: 'red' },
  stockout: { label: 'Sem estoque', color: 'red' },
  below_min: { label: 'Abaixo do mínimo', color: 'orange' },
  ok: { label: 'OK', color: 'green' },
};

export const MOVEMENT_KIND: Record<string, string> = {
  receipt: 'Entrada',
  issue: 'Saída',
  transfer: 'Transferência',
  adjustment: 'Ajuste',
  assembly_consume: 'Consumo montagem',
  assembly_output: 'Saída montagem',
  ship: 'Expedição',
  count: 'Contagem',
};

export const DRAFT_STATUS: Record<string, string> = {
  draft: 'Rascunho',
  approved: 'Aprovada',
  sent: 'Enviada',
  partially_received: 'Recebimento parcial',
  received: 'Recebida',
  cancelled: 'Cancelada',
};

export const ALERT_SEVERITY: Record<string, string> = {
  shortage: 'Falta p/ pedidos',
  stockout: 'Sem estoque',
  low_stock: 'Abaixo do mínimo',
};

export const ALERT_EVENT_KIND: Record<string, string> = {
  created: 'Criado',
  escalated: 'Agravado',
  acknowledged: 'Reconhecido',
  resolved: 'Resolvido',
  draft_linked: 'Minuta vinculada',
};

export function formatQty(n: number | string | null | undefined, uom?: string): string {
  if (n == null || n === '') return '—';
  const v = typeof n === 'string' ? Number(n) : n;
  const s = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 4 }).format(v);
  return uom ? `${s} ${uom}` : s;
}
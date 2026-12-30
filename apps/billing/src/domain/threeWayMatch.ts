import { t } from '../i18n';
import { localized } from '../flutics-ui';
export type MatchStatus = 'conferido' | 'parcial' | 'divergencia';

export type PoMatchRow = {
  po_id: string;
  po_number: string;
  supplier: string;
  status: string;
  currency: string;
  ordered_minor: number;
  received_minor: number;
  billed_minor: number;
};

const TOLERANCE = 1;

export function matchPo(row: Pick<PoMatchRow, 'ordered_minor' | 'received_minor' | 'billed_minor'>): MatchStatus {
  const ordered = Number(row.ordered_minor);
  const received = Number(row.received_minor);
  const billed = Number(row.billed_minor);
  if (billed > ordered + TOLERANCE || billed > received + TOLERANCE) return 'divergencia';
  if (received === 0 && billed === 0) return 'parcial';
  if (Math.abs(billed - received) <= TOLERANCE) return 'conferido';
  return 'parcial';
}

export function matchLabel(status: MatchStatus): string {
  return ({ conferido: t('Matched'), parcial: t('Partial'), divergencia: t('Divergence') } as const)[status];
}

export function matchTone(status: MatchStatus): 'success' | 'warning' | 'danger' {
  return ({ conferido: 'success', parcial: 'warning', divergencia: 'danger' } as const)[status];
}

export function billMatch(
  bill: { po_id?: string | null; currency?: string | null },
  poById: Map<string, PoMatchRow>,
): MatchStatus | null {
  if (!bill.po_id) return null;
  const po = poById.get(String(bill.po_id));
  if (!po) return null;
  const billCur = bill.currency ?? 'BRL';
  if (billCur !== po.currency) return null;
  return matchPo(po);
}

export function remainingToBill(po: Pick<PoMatchRow, 'received_minor' | 'billed_minor'>): number {
  return Math.max(Number(po.received_minor) - Number(po.billed_minor), 0);
}

const PO_STATUS_LABELS: Record<string, string> = localized({
  sent: 'Sent',
  partially_received: 'Partially received',
  received: 'Received',
  approved: 'Approved',
});

export function poStatusLabel(status: string): string {
  return PO_STATUS_LABELS[status] ?? status;
}
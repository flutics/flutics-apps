import { t } from '../i18n';
import '../i18n';
import type { Tone } from '../flutics-ui';
import { currentLocale } from '../flutics-ui';
import { localized } from '../flutics-ui';
export type LineStage =
  | 'rascunho'
  | 'pedido'
  | 'pecas_reservadas'
  | 'em_montagem'
  | 'em_estoque'
  | 'em_expedicao'
  | 'entregue';

export const LINE_STAGE_LABEL: Record<string, string> = localized({
  rascunho: 'Draft',
  pedido: 'Order',
  pecas_reservadas: 'Reserved parts',
  em_montagem: 'In assembly',
  em_estoque: 'In stock',
  em_expedicao: 'Shipping',
  entregue: 'Delivered',
});

export const LINE_STAGE_ORDER: LineStage[] = [
  'pedido',
  'pecas_reservadas',
  'em_montagem',
  'em_estoque',
  'em_expedicao',
  'entregue',
];

export const ORDER_STATUS_LABEL: Record<string, string> = localized({
  draft: 'Draft',
  confirmed: 'Confirmed',
  in_fulfillment: 'In fulfillment',
  shipped: 'Shipped',
  delivered: 'Delivered',
  closed: 'Closed',
  cancelled: 'Cancelled',
});

export const RESERVATION_LABEL: Record<string, string> = localized({
  none: 'No reservation',
  pending: 'Pending',
  partial: 'Partial',
  full: 'Full',
});

export const QUOTE_STATUS_LABEL: Record<string, string> = localized({
  draft: 'Draft',
  sent: 'Sent',
  accepted: 'Accepted',
  declined: 'Declined',
  revised: 'Revised',
  expired: 'Expired',
});

export const PIPELINE_STAGE_LABEL: Record<string, string> = localized({
  lead: 'Lead',
  qualified: 'Qualified',
  proposal: 'Proposal',
  negotiation: 'Negotiation',
  won: 'Won',
  lost: 'Lost',
});

export const PIPELINE_STAGES = ['lead', 'qualified', 'proposal', 'negotiation', 'won', 'lost'] as const;

export const PIPELINE_STAGE_TONE: Record<string, Tone> = {
  lead: 'neutral',
  qualified: 'info',
  proposal: 'primary',
  negotiation: 'warning',
  won: 'success',
  lost: 'danger',
};

export const ADDRESS_KIND_LABEL: Record<string, string> = localized({ billing: 'Billing', shipping: 'Shipping' });

export const ORDER_STATUS_TONE: Record<string, Tone> = {
  draft: 'neutral',
  confirmed: 'info',
  in_fulfillment: 'primary',
  shipped: 'primary',
  delivered: 'success',
  closed: 'neutral',
  cancelled: 'danger',
};

export const QUOTE_STATUS_TONE: Record<string, Tone> = { draft: 'neutral', sent: 'info', accepted: 'success', declined: 'danger', revised: 'neutral', expired: 'warning' };

export const SOURCE_LABEL: Record<string, string> = localized({
  inbox: 'Inbox',
  web: 'Website',
  referral: 'Referral',
  visit: 'Visit',
  trade_show: 'Trade show',
  other: 'Other',
});

export const MAKE_POLICY_LABEL: Record<string, string> = localized({ make: 'Made', buy: 'Purchased', resell: 'Resale' });

export const EVENT_LABEL: Record<string, string> = localized({
  created: 'Order created',
  confirmed: 'Order confirmed',
  revised: 'Order revised',
  reservation_requested: 'Reservation requested',
  reservation_result: 'Reservation updated',
  delivered: 'Delivery recorded',
  cancelled: 'Order cancelled',
  note: 'Note',
});

export const options = (labels: Record<string, string>) => Object.entries(labels).map(([value, label]) => ({ value, label }));

export const ACTIVITY_KIND_LABEL: Record<string, string> = localized({
  call: 'Call',
  visit: 'Visit',
  email: 'E-mail',
  note: 'Note',
  task: 'Task',
});

export const CONTACT_ROLE_LABEL: Record<string, string> = localized({
  buyer: 'Buyer',
  architect: 'Architect',
  finance: 'Finance',
  site: t('Website'),
  other: 'Other',
});

export const SEGMENT_LABEL: Record<string, string> = localized({
  architect: 'Architecture',
  distributor: 'Distributor',
  contractor: 'Contractor',
  retail: 'Retail',
  end_customer: 'End customer',
  wholesale: 'Wholesale',
  food_service: 'Food service',
  services: 'Services',
  industry: 'Industry',
  public_sector: 'Public sector',
  other: 'Other',
});

export const ACCOUNT_STATUS_LABEL: Record<string, string> = localized({
  prospect: 'Prospect',
  active: 'Active',
  inactive: 'Inactive',
});

export const PRODUCT_STATUS_LABEL: Record<string, string> = localized({
  active: 'Active',
  discontinued: 'Discontinued',
  draft: 'Draft',
});

export function formatQty(qty: number | null | undefined, uom?: string): string {
  if (qty == null) return '—';
  const n = Number(qty);
  if (!Number.isFinite(n)) return '—';
  const s = n.toLocaleString(currentLocale(), { maximumFractionDigits: 4 });
  return uom ? `${s} ${uom}` : s;
}

export function formatInstagram(handle: string | null | undefined): string {
  if (!handle) return '—';
  const h = handle.trim().replace(/^@+/, '');
  return h ? `@${h}` : '—';
}

export function formatDatePt(iso: string | null | undefined): string {
  if (!iso) return '—';
  try {
    // A bare date is a calendar day: format it in UTC so it does not show the day before.
    return new Date(iso).toLocaleDateString(currentLocale(), iso.length === 10 ? { timeZone: 'UTC' } : undefined);
  } catch {
    return iso;
  }
}

const TZ = 'America/Sao_Paulo';

export function formatDateTimeShort(iso: string | null | undefined): string {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    const date = d.toLocaleDateString(currentLocale(), { day: '2-digit', month: '2-digit', timeZone: TZ });
    const time = d.toLocaleTimeString(currentLocale(), { hour: '2-digit', minute: '2-digit', timeZone: TZ });
    return `${date} ${time}`;
  } catch {
    return iso;
  }
}

export function formatDateShort(iso: string | null | undefined): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleDateString(currentLocale(), { day: '2-digit', month: '2-digit', timeZone: TZ });
  } catch {
    return iso;
  }
}

export const MOVEMENT_KIND_LABEL: Record<string, string> = localized({
  receipt: 'Receipt',
  issue: 'Issue',
  transfer: 'Transfer',
  adjustment: 'Adjustment',
  assembly_consume: 'Assembly · consume',
  assembly_output: 'Assembly · output',
  ship: 'Shipping',
  count: 'Count',
  reserve: 'Reservation',
});
export const LOST_REASON_LABEL: Record<string, string> = localized({
  price: 'Price above expectations',
  competitor: 'Lost to competitor',
  no_response: 'Customer stopped responding',
  cancelled: 'Project cancelled or postponed',
  other: 'Other reason',
});

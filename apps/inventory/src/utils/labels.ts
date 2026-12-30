import '../i18n';
import type { Tone } from '../flutics-ui';
import { currentLocale, localized, localizedList, localizedMeta } from '../flutics-ui';
import { t } from '../i18n';
export type { Tone };

export const ITEM_KIND: Record<string, string> = localized({
  raw_material: 'Raw material',
  component: 'Component',
  semi_finished: 'Semi-finished',
  finished_good: 'Finished good',
  packaging: 'Packaging',
  consumable: 'Consumable',
});

export const UOMS = localizedList(['un', 'kg', 'g', 'm', 'cm', 'l', 'ml', 'cx', 'pc']);

export const SITUATION: Record<string, { label: string; tone: Tone }> = localizedMeta({
  shortage: { label: 'Short for orders', tone: 'danger' },
  stockout: { label: 'Out of stock', tone: 'danger' },
  below_min: { label: 'Below minimum', tone: 'warning' },
  ok: { label: 'OK', tone: 'success' },
});

export const MOVEMENT_KIND: Record<string, { label: string; tone: Tone; sign: 1 | -1 | 0 }> = localizedMeta({
  receipt: { label: 'Receipt', tone: 'success', sign: 1 },
  issue: { label: 'Issue', tone: 'warning', sign: -1 },
  transfer: { label: 'Transfer', tone: 'info', sign: 0 },
  adjustment: { label: 'Adjustment', tone: 'neutral', sign: 0 },
  assembly_consume: { label: 'Assembly consume', tone: 'warning', sign: -1 },
  assembly_output: { label: 'Assembly output', tone: 'success', sign: 1 },
  ship: { label: 'Shipping', tone: 'primary', sign: -1 },
  count: { label: 'Count', tone: 'neutral', sign: 0 },
});

export const DRAFT_STATUS: Record<string, { label: string; tone: Tone }> = localizedMeta({
  draft: { label: 'Draft', tone: 'neutral' },
  approved: { label: 'Approved', tone: 'info' },
  sent: { label: 'Sent', tone: 'primary' },
  partially_received: { label: 'Partially received', tone: 'warning' },
  received: { label: 'Received', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'danger' },
});

export const DRAFT_ORIGIN: Record<string, string> = localized({
  auto_alert: 'Automatic (alert)',
  run: 'Replenishment',
  manual: 'Manual',
});

export const LINE_REASON: Record<string, { label: string; tone: Tone }> = localizedMeta({
  shortage: { label: 'Short for order', tone: 'danger' },
  low_stock: { label: 'Reorder level', tone: 'warning' },
  manual: { label: 'Manual', tone: 'neutral' },
});

export const ALERT_SEVERITY: Record<string, { label: string; tone: Tone }> = localizedMeta({
  shortage: { label: 'Short for orders', tone: 'danger' },
  stockout: { label: 'Out of stock', tone: 'danger' },
  low_stock: { label: 'Below minimum', tone: 'warning' },
});

export const ALERT_EVENT_KIND: Record<string, { label: string; tone: Tone }> = localizedMeta({
  opened: { label: 'Alert opened', tone: 'warning' },
  retriggered: { label: 'Triggered again', tone: 'warning' },
  escalated: { label: 'Escalated', tone: 'danger' },
  draft_line_added: { label: 'Added to purchase draft', tone: 'primary' },
  acknowledged: { label: 'Acknowledged', tone: 'info' },
  resolved: { label: 'Resolved', tone: 'success' },
});

export const RESERVATION_STATUS: Record<string, { label: string; tone: Tone }> = localizedMeta({
  active: { label: 'Active', tone: 'primary' },
  consumed: { label: 'Consumed', tone: 'success' },
  released: { label: 'Released', tone: 'neutral' },
});

export const SUPPLIER_STATUS: Record<string, { label: string; tone: Tone }> = localizedMeta({
  active: { label: 'Active', tone: 'success' },
  evaluating: { label: 'Evaluating', tone: 'warning' },
  inactive: { label: 'Inactive', tone: 'neutral' },
});

export const CONTACT_ROLE: Record<string, string> = localized({
  sales: 'Sales',
  finance: 'Finance',
  logistics: 'Logistics',
  quality: 'Quality',
  other: 'Other',
});

export function formatQty(n: number | string | null | undefined, uom?: string): string {
  if (n == null || n === '') return '—';
  const v = typeof n === 'string' ? Number(n) : n;
  if (!Number.isFinite(v)) return '—';
  const s = new Intl.NumberFormat(currentLocale(), { maximumFractionDigits: 4 }).format(v);
  return uom ? `${s} ${uom}` : s;
}

const rtf = () => new Intl.RelativeTimeFormat(currentLocale(), { numeric: 'auto' });

export function relativeTime(iso: unknown, now = Date.now()): string {
  if (!iso) return '—';
  const ts = new Date(String(iso)).getTime();
  if (!Number.isFinite(ts)) return '—';
  const sec = Math.round((ts - now) / 1000);
  const abs = Math.abs(sec);
  if (abs < 45) return t('now');
  if (abs < 3600) return rtf().format(Math.round(sec / 60), 'minute');
  if (abs < 86400) return rtf().format(Math.round(sec / 3600), 'hour');
  if (abs < 86400 * 30) return rtf().format(Math.round(sec / 86400), 'day');
  return formatDate(iso);
}

export function formatDate(iso: unknown): string {
  if (!iso) return '—';
  const d = new Date(String(iso));
  if (!Number.isFinite(d.getTime())) return '—';
  // A date-only value is parsed as UTC midnight; format it in UTC so it keeps its day west of Greenwich.
  const timeZone = /^\d{4}-\d{2}-\d{2}$/.test(String(iso)) ? 'UTC' : undefined;
  return new Intl.DateTimeFormat(currentLocale(), { day: '2-digit', month: 'short', year: 'numeric', timeZone }).format(d);
}

export { initials } from '../flutics-ui';

// Server raises a few English messages from triggers; localize them for display.
const ERROR_MESSAGES: [RegExp, string][] = [
  [/insufficient stock/i, 'Insufficient stock at the issue location.'],
  [/stock reserved/i, 'Stock is reserved for orders: release the reservation before issuing or transferring.'],
  [/same location/i, 'Choose different source and destination locations.'],
  [/reason required/i, 'Enter a reason for the adjustment or count.'],
  [/to_location required/i, 'Enter the destination location.'],
  [/from_location required/i, 'Enter the source location.'],
  [/locations required/i, 'Enter the source and destination locations.'],
  [/location required/i, 'Enter the location.'],
  [/rate limit|too many/i, 'Too many requests. Wait a few seconds.'],
  [/forbidden|permission|not allowed|not permitted|row-level security/i, 'You do not have permission for this action.'],
  [/^Request failed/i, 'Could not complete. Try again.'],
];

export function friendlyError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  for (const [re, key] of ERROR_MESSAGES) if (re.test(msg)) return t(key);
  return msg || t('Could not complete. Try again.');
}

const ON_ORDER = ['sent', 'partially_received'];

/** An order already sent to the supplier whose expected date has passed. Dates are yyyy-mm-dd, so string order is date order. */
export function isLateOrder(status: unknown, expectedOn: unknown, today: string): boolean {
  return ON_ORDER.includes(String(status)) && typeof expectedOn === 'string' && expectedOn.slice(0, 10) < today;
}

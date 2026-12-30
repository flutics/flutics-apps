// The order-to-cash stages and the leave events the catalog documents.
import { t } from './i18n';

type Stage = { key: 'confirmed' | 'production' | 'shipping' | 'billing' | 'closed'; label: string; node: string; app: string };
const stage = (key: Stage['key'], label: string, node: string, app: string): Stage => ({
  key,
  get label() { return t(label); },
  node,
  get app() { return t(app); },
});
export const STAGES = [
  stage('confirmed', 'Confirmed', 'confirm', 'Sales'),
  stage('production', 'In production', 'produce', 'Production'),
  stage('shipping', 'In shipping', 'ship', 'Shipping'),
  stage('billing', 'Billing', 'invoice', 'Billing'),
  stage('closed', 'Closed', 'close', 'Sales'),
] as const;
export type StageKey = (typeof STAGES)[number]['key'];

/** Event published when an order leaves a stage, from the catalog. */
export const LEAVE_EVENT: Record<StageKey, string | null> = {
  confirmed: 'sales.order_confirmed.v1',
  production: 'production.work_order_completed.v1',
  shipping: 'shipping.shipment_delivered.v1',
  billing: 'billing.invoice_paid.v1',
  closed: null,
};

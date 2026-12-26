/** Inventory query row shapes — mirror `apps/inventory/tests/fixtures/sampleData.ts`. */

export type InventoryStockRow = {
  id: string;
  sku: string;
  name: string;
  kind: string;
  uom: string;
  min_qty: number;
  on_hand: number;
  reserved: number;
  available: number;
  incoming_qty: number;
  situation: string;
};

export type InventoryDraftListRow = {
  id: string;
  number: string;
  status: string;
  origin: string;
  currency: string;
  total_minor: number;
  supplier: string;
  updated_at: string;
};

export type InventoryAlertRow = {
  id: string;
  item_id: string;
  sku: string;
  item_name: string;
  severity: string;
  status: string;
  available_now: number;
  min_qty: number;
  shortage_qty: number;
  trigger_count: number;
  last_triggered_at: string;
  draft_number: string | null;
  draft_line_id: string | null;
};

export type InventorySupplierRow = {
  id: string;
  name: string;
  category: string;
  city: string;
  status: string;
  lead_time_days: number;
  min_order_minor: number;
  currency: string;
  item_count: number;
  open_draft: string | null;
};

export type InventorySearchHit = {
  kind: string;
  id: string;
  label: string;
  subtitle: string;
  ref: string;
};